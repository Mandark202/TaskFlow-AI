import json
from datetime import date
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.config import get_settings
from app.database import get_db
from app.models.user import User
from app.models.task import Task
from app.models.os_models import AIConversation
from app.services.ai_service import (
    build_algorithmic_daily_plan,
    build_reschedule_suggestions,
    call_llm,
    parse_voice_task_fallback,
)
from app.services.task_service import log_activity, refresh_overdue_statuses
from app.utils.datetime_utils import is_task_overdue, local_now

router = APIRouter(prefix="/api/ai", tags=["AI Intelligence"])
settings = get_settings()


class PlanRequest(BaseModel):
    work_start_hour: int = Field(default=9, ge=5, le=14)
    work_end_hour: int = Field(default=18, ge=12, le=23)


class RescheduleApplyItem(BaseModel):
    task_id: int
    new_due_date: date
    new_due_time: Optional[str] = None


class RescheduleApplyRequest(BaseModel):
    items: List[RescheduleApplyItem]


class CoachChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)


class VoiceParseRequest(BaseModel):
    transcript: str = Field(..., min_length=2, max_length=1000)


@router.get("/status")
def ai_status():
    provider = settings.ai_provider
    return {
        "configured": provider != "none",
        "provider": provider,
        "model": (
            settings.GEMINI_MODEL if provider == "gemini"
            else settings.OPENAI_MODEL if provider == "openai"
            else None
        ),
    }


@router.post("/plan-day")
async def plan_day(
    payload: PlanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    refresh_overdue_statuses(db, current_user.id)
    tasks = db.query(Task).filter(Task.user_id == current_user.id).all()
    plan = build_algorithmic_daily_plan(tasks, payload.work_start_hour, payload.work_end_hour)

    ai_summary: Optional[str] = None
    mode = "algorithmic"
    if settings.ai_provider != "none" and plan["blocks"]:
        try:
            prompt = (
                f"Here is a user's optimized daily task schedule for {plan['date']}:\n"
                f"{json.dumps(plan['blocks'], indent=2)}\n"
                f"Deferred tasks: {json.dumps(plan['deferred'])}\n"
                "Provide a crisp, motivating 2-sentence executive summary with one focus tip."
            )
            text, used_provider = await call_llm(
                "You are TaskFlow AI, a concise, practical personal productivity strategist.",
                prompt,
            )
            if text:
                ai_summary = text
                mode = used_provider
        except Exception:
            # Keep the algorithmic schedule intact if LLM call fails
            ai_summary = None

    return {
        **plan,
        "mode": mode,
        "ai_summary": ai_summary,
    }


@router.post("/reschedule/suggest")
def suggest_reschedule(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    refresh_overdue_statuses(db, current_user.id)
    tasks = db.query(Task).filter(Task.user_id == current_user.id).all()
    suggestions = build_reschedule_suggestions(tasks)
    return {
        "count": len(suggestions),
        "suggestions": suggestions,
    }


@router.post("/reschedule/apply")
def apply_reschedule(
    payload: RescheduleApplyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    updated = 0
    for item in payload.items:
        task = db.query(Task).filter(Task.id == item.task_id, Task.user_id == current_user.id).first()
        if not task or task.status == "completed":
            continue
        task.due_date = item.new_due_date
        if item.new_due_time:
            task.due_time = item.new_due_time
        task.reschedule_count = (task.reschedule_count or 0) + 1
        task.status = "overdue" if is_task_overdue(task.due_date, task.due_time, "pending") else "pending"
        log_activity(
            db,
            current_user.id,
            "updated",
            f"Rescheduled '{task.title}' to {item.new_due_date.isoformat()}",
            task_id=task.id,
        )
        updated += 1
    db.commit()
    return {"updated": updated}


@router.get("/coach/history")
def coach_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msgs = (
        db.query(AIConversation)
        .filter(AIConversation.user_id == current_user.id)
        .order_by(AIConversation.created_at.asc())
        .limit(60)
        .all()
    )
    return {
        "ai_configured": settings.ai_provider != "none",
        "provider": settings.ai_provider,
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "provider": m.provider,
                "created_at": m.created_at.isoformat(),
            }
            for m in msgs
        ],
    }


@router.post("/coach/chat")
async def coach_chat(
    payload: CoachChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if settings.ai_provider == "none":
        raise HTTPException(
            status_code=503,
            detail=(
                "AI Coach requires a real AI API key. Add GEMINI_API_KEY or OPENAI_API_KEY "
                "to backend/.env and restart the backend server."
            ),
        )

    refresh_overdue_statuses(db, current_user.id)
    tasks = db.query(Task).filter(Task.user_id == current_user.id).all()
    active_summary = [
        {
            "title": t.title,
            "status": t.status,
            "priority": t.priority,
            "category": t.category,
            "due_date": t.due_date.isoformat() if t.due_date else None,
            "estimated_minutes": t.estimated_minutes or 30,
            "reschedule_count": t.reschedule_count or 0,
        }
        for t in tasks[:30]
    ]

    user_msg = AIConversation(
        user_id=current_user.id,
        role="user",
        content=payload.message.strip(),
        provider=settings.ai_provider,
    )
    db.add(user_msg)
    db.flush()

    system_prompt = (
        f"You are TaskFlow AI, an expert personal productivity coach helping {current_user.name}. "
        "Give concise, actionable, encouraging advice grounded ONLY in the user's real task data below. "
        "Never invent fake tasks or stats.\n"
        f"Today: {local_now().date().isoformat()}\n"
        f"User tasks ({len(tasks)} total, showing up to 30): {json.dumps(active_summary)}"
    )

    try:
        reply_text, used_provider = await call_llm(system_prompt, payload.message.strip())
    except RuntimeError as exc:
        db.rollback()
        raise HTTPException(status_code=502, detail=str(exc))

    if not reply_text:
        db.rollback()
        raise HTTPException(status_code=502, detail="AI provider returned an empty response.")

    assistant_msg = AIConversation(
        user_id=current_user.id,
        role="assistant",
        content=reply_text,
        provider=used_provider,
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)

    return {
        "user_message": {
            "id": user_msg.id,
            "role": user_msg.role,
            "content": user_msg.content,
            "provider": user_msg.provider,
            "created_at": user_msg.created_at.isoformat(),
        },
        "assistant_message": {
            "id": assistant_msg.id,
            "role": assistant_msg.role,
            "content": assistant_msg.content,
            "provider": assistant_msg.provider,
            "created_at": assistant_msg.created_at.isoformat(),
        },
    }


@router.delete("/coach/history")
def clear_coach_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(AIConversation).filter(AIConversation.user_id == current_user.id).delete()
    db.commit()
    return {"message": "Conversation cleared"}


@router.post("/voice-parse")
async def voice_parse(
    payload: VoiceParseRequest,
    current_user: User = Depends(get_current_user),
):
    if settings.ai_provider != "none":
        try:
            today_str = local_now().date().isoformat()
            system_prompt = (
                f"Extract a structured task JSON from the user's spoken instruction. Today is {today_str}. "
                "Return ONLY JSON with keys: title, description, category (Work|Personal|Health|Finance|Learning|Errands), "
                "priority (low|medium|high), due_date (YYYY-MM-DD or null), due_time (HH:MM 24h or null), "
                "estimated_minutes (integer 10-180), reminder_time (YYYY-MM-DDTHH:MM:00 or null)."
            )
            text, used_provider = await call_llm(system_prompt, payload.transcript, json_mode=True)
            if text:
                parsed = json.loads(text)
                parsed["mode"] = used_provider
                return parsed
        except Exception:
            pass
    return parse_voice_task_fallback(payload.transcript)
