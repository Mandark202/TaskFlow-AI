from datetime import date, datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user
from app.config import get_settings
from app.database import get_db
from app.models.user import User
from app.models.task import Task
from app.models.os_models import FocusSession, DailyReflection, Goal, GoalMilestone
from app.services.gamification_service import (
    get_gamification_snapshot,
    get_productivity_heatmap,
    get_procrastination_insights,
)
from app.services.task_service import log_activity, refresh_overdue_statuses
from app.utils.datetime_utils import local_now

router = APIRouter(prefix="/api/os", tags=["Productivity OS"])
settings = get_settings()


# ---- Schemas ----
class FocusSessionCreate(BaseModel):
    task_id: Optional[int] = None
    mode: str = Field(default="25", pattern="^(25|50|custom)$")
    duration_minutes: int = Field(..., ge=1, le=240)
    completed: bool = True
    notes: Optional[str] = Field(None, max_length=300)


class ReflectionUpsert(BaseModel):
    mood: str = Field(default="good", pattern="^(energized|good|neutral|tired|stressed)$")
    wins: Optional[str] = Field(None, max_length=2000)
    blockers: Optional[str] = Field(None, max_length=2000)
    tomorrow_plan: Optional[str] = Field(None, max_length=2000)


class GoalCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    description: Optional[str] = Field(None, max_length=2000)
    category: str = Field(default="Personal", max_length=60)
    target_date: Optional[date] = None
    auto_breakdown: bool = True


class MilestoneToggle(BaseModel):
    is_completed: bool


# ---- Gamification & Heatmap ----
@router.get("/gamification")
def gamification(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return get_gamification_snapshot(db, current_user.id)


@router.get("/heatmap")
def heatmap(
    days: int = Query(182, ge=30, le=365),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_productivity_heatmap(db, current_user.id, days=days)


@router.get("/procrastination")
def procrastination(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return get_procrastination_insights(db, current_user.id)


# ---- Morning Briefing ----
@router.get("/morning-briefing")
def morning_briefing(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    refresh_overdue_statuses(db, current_user.id)
    today = local_now().date()
    tasks = db.query(Task).filter(Task.user_id == current_user.id).all()
    snap = get_gamification_snapshot(db, current_user.id)

    today_pending = [t for t in tasks if t.due_date == today and t.status != "completed"]
    today_done = [t for t in tasks if t.due_date == today and t.status == "completed"]
    overdue = [t for t in tasks if t.status == "overdue"]

    priority_rank = {"high": 0, "medium": 1, "low": 2}
    focus_candidates = sorted(
        today_pending + overdue,
        key=lambda t: (t.status != "overdue", priority_rank.get(t.priority, 3), t.due_time or "99:99"),
    )[:3]

    total_minutes = sum(t.estimated_minutes or 30 for t in today_pending)
    return {
        "date": today.isoformat(),
        "greeting_name": current_user.name.split(" ")[0],
        "pending_today": len(today_pending),
        "completed_today": len(today_done),
        "overdue_count": len(overdue),
        "estimated_focus_minutes": total_minutes,
        "current_streak": snap["current_streak"],
        "level": snap["level"],
        "total_xp": snap["total_xp"],
        "top_priorities": [
            {
                "id": t.id,
                "title": t.title,
                "priority": t.priority,
                "status": t.status,
                "due_time": t.due_time,
                "estimated_minutes": t.estimated_minutes or 30,
            }
            for t in focus_candidates
        ],
        "ai_provider": settings.ai_provider,
    }


# ---- Focus Mode ----
@router.get("/focus/sessions")
def list_focus_sessions(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sessions = (
        db.query(FocusSession)
        .filter(FocusSession.user_id == current_user.id)
        .order_by(FocusSession.completed_at.desc())
        .limit(40)
        .all()
    )
    today = local_now().date()
    week_start = today - timedelta(days=today.weekday())
    completed_sessions = [s for s in sessions if s.completed]

    today_minutes = sum(s.duration_minutes for s in completed_sessions if s.completed_at and s.completed_at.date() == today)
    week_minutes = sum(s.duration_minutes for s in completed_sessions if s.completed_at and s.completed_at.date() >= week_start)
    total_minutes = sum(s.duration_minutes for s in completed_sessions)

    task_map = {
        t.id: t.title
        for t in db.query(Task.id, Task.title).filter(Task.user_id == current_user.id).all()
    }

    return {
        "stats": {
            "total_sessions": len(completed_sessions),
            "today_minutes": today_minutes,
            "week_minutes": week_minutes,
            "total_minutes": total_minutes,
        },
        "sessions": [
            {
                "id": s.id,
                "task_id": s.task_id,
                "task_title": task_map.get(s.task_id) if s.task_id else None,
                "mode": s.mode,
                "duration_minutes": s.duration_minutes,
                "completed": s.completed,
                "notes": s.notes,
                "completed_at": s.completed_at.isoformat() if s.completed_at else None,
            }
            for s in sessions
        ],
    }


@router.post("/focus/sessions", status_code=status.HTTP_201_CREATED)
def create_focus_session(
    payload: FocusSessionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = local_now()
    session = FocusSession(
        user_id=current_user.id,
        task_id=payload.task_id,
        mode=payload.mode,
        duration_minutes=payload.duration_minutes,
        completed=payload.completed,
        notes=payload.notes.strip() if payload.notes else None,
        started_at=now - timedelta(minutes=payload.duration_minutes),
        completed_at=now,
    )
    db.add(session)
    log_activity(
        db,
        current_user.id,
        "completed",
        f"Completed a {payload.duration_minutes}-min Focus session",
        task_id=payload.task_id,
    )
    db.commit()
    db.refresh(session)
    return {
        "id": session.id,
        "duration_minutes": session.duration_minutes,
        "mode": session.mode,
        "completed": session.completed,
        "completed_at": session.completed_at.isoformat() if session.completed_at else None,
        "xp_earned": max(10, int(session.duration_minutes * 0.8)) if session.completed else 0,
    }


# ---- Daily Reflections ----
@router.get("/reflections")
def list_reflections(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(DailyReflection)
        .filter(DailyReflection.user_id == current_user.id)
        .order_by(DailyReflection.reflection_date.desc())
        .limit(30)
        .all()
    )
    return [
        {
            "id": r.id,
            "reflection_date": r.reflection_date.isoformat(),
            "mood": r.mood,
            "wins": r.wins or "",
            "blockers": r.blockers or "",
            "tomorrow_plan": r.tomorrow_plan or "",
            "completed_count": r.completed_count,
            "pending_count": r.pending_count,
            "updated_at": r.updated_at.isoformat() if r.updated_at else None,
        }
        for r in rows
    ]


@router.put("/reflections/{reflection_date}")
def upsert_reflection(
    reflection_date: date,
    payload: ReflectionUpsert,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tasks = db.query(Task).filter(Task.user_id == current_user.id).all()
    completed_count = sum(
        1 for t in tasks if t.status == "completed" and t.completed_at and t.completed_at.date() == reflection_date
    )
    pending_count = sum(1 for t in tasks if t.due_date == reflection_date and t.status != "completed")

    row = (
        db.query(DailyReflection)
        .filter(DailyReflection.user_id == current_user.id, DailyReflection.reflection_date == reflection_date)
        .first()
    )
    if row:
        row.mood = payload.mood
        row.wins = payload.wins
        row.blockers = payload.blockers
        row.tomorrow_plan = payload.tomorrow_plan
        row.completed_count = completed_count
        row.pending_count = pending_count
    else:
        row = DailyReflection(
            user_id=current_user.id,
            reflection_date=reflection_date,
            mood=payload.mood,
            wins=payload.wins,
            blockers=payload.blockers,
            tomorrow_plan=payload.tomorrow_plan,
            completed_count=completed_count,
            pending_count=pending_count,
        )
        db.add(row)
        log_activity(db, current_user.id, "created", f"Logged evening reflection for {reflection_date.isoformat()}")

    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "reflection_date": row.reflection_date.isoformat(),
        "mood": row.mood,
        "wins": row.wins or "",
        "blockers": row.blockers or "",
        "tomorrow_plan": row.tomorrow_plan or "",
        "completed_count": row.completed_count,
        "pending_count": row.pending_count,
    }


# ---- Goals & Breakdown ----
def _generate_goal_milestones(goal: Goal) -> List[GoalMilestone]:
    today = local_now().date()
    end = goal.target_date or (today + timedelta(days=30))
    span_days = max(7, (end - today).days)
    milestones = [
        GoalMilestone(
            goal_id=goal.id,
            title=f"Define scope & success metrics for '{goal.title}'",
            horizon="monthly",
            due_date=today + timedelta(days=min(span_days, 28)),
        ),
        GoalMilestone(
            goal_id=goal.id,
            title=f"Complete core milestone for '{goal.title}'",
            horizon="weekly",
            due_date=today + timedelta(days=max(3, span_days // 3)),
        ),
        GoalMilestone(
            goal_id=goal.id,
            title=f"Review progress & adjust plan for '{goal.title}'",
            horizon="weekly",
            due_date=today + timedelta(days=max(7, (span_days * 2) // 3)),
        ),
        GoalMilestone(
            goal_id=goal.id,
            title=f"Spend 30 min kickstarting '{goal.title}'",
            horizon="daily",
            due_date=today,
        ),
    ]
    return milestones


@router.get("/goals")
def list_goals(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    goals = (
        db.query(Goal)
        .options(selectinload(Goal.milestones))
        .filter(Goal.user_id == current_user.id)
        .order_by(Goal.created_at.desc())
        .all()
    )
    return [
        {
            "id": g.id,
            "title": g.title,
            "description": g.description,
            "category": g.category,
            "target_date": g.target_date.isoformat() if g.target_date else None,
            "status": g.status,
            "milestones": [
                {
                    "id": m.id,
                    "title": m.title,
                    "horizon": m.horizon,
                    "due_date": m.due_date.isoformat() if m.due_date else None,
                    "is_completed": m.is_completed,
                    "task_id": m.task_id,
                }
                for m in g.milestones
            ],
        }
        for g in goals
    ]


@router.post("/goals", status_code=status.HTTP_201_CREATED)
def create_goal(
    payload: GoalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    goal = Goal(
        user_id=current_user.id,
        title=payload.title.strip(),
        description=payload.description.strip() if payload.description else None,
        category=payload.category.strip() or "Personal",
        target_date=payload.target_date,
    )
    db.add(goal)
    db.flush()

    if payload.auto_breakdown:
        for ms in _generate_goal_milestones(goal):
            db.add(ms)
            # Also create a real actionable task for daily milestones
            if ms.horizon == "daily":
                t = Task(
                    user_id=current_user.id,
                    title=ms.title,
                    category=goal.category,
                    priority="medium",
                    status="pending",
                    due_date=ms.due_date,
                    estimated_minutes=30,
                    goal_id=goal.id,
                )
                db.add(t)
                db.flush()
                ms.task_id = t.id

    log_activity(db, current_user.id, "created", f"Created goal '{goal.title}' with milestones")
    db.commit()
    db.refresh(goal)
    return {
        "id": goal.id,
        "title": goal.title,
        "description": goal.description,
        "category": goal.category,
        "target_date": goal.target_date.isoformat() if goal.target_date else None,
        "status": goal.status,
        "milestones": [
            {
                "id": m.id,
                "title": m.title,
                "horizon": m.horizon,
                "due_date": m.due_date.isoformat() if m.due_date else None,
                "is_completed": m.is_completed,
                "task_id": m.task_id,
            }
            for m in goal.milestones
        ],
    }


@router.patch("/goals/{goal_id}/milestones/{milestone_id}")
def toggle_milestone(
    goal_id: int,
    milestone_id: int,
    payload: MilestoneToggle,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    goal = db.query(Goal).filter(Goal.id == goal_id, Goal.user_id == current_user.id).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    ms = db.query(GoalMilestone).filter(GoalMilestone.id == milestone_id, GoalMilestone.goal_id == goal_id).first()
    if not ms:
        raise HTTPException(status_code=404, detail="Milestone not found")
    ms.is_completed = payload.is_completed
    all_done = all(m.is_completed for m in goal.milestones)
    goal.status = "completed" if (goal.milestones and all_done) else "active"
    db.commit()
    return {"id": ms.id, "is_completed": ms.is_completed, "goal_status": goal.status}


@router.post("/goals/{goal_id}/milestones/{milestone_id}/to-task")
def convert_milestone_to_task(
    goal_id: int,
    milestone_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    goal = db.query(Goal).filter(Goal.id == goal_id, Goal.user_id == current_user.id).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    ms = db.query(GoalMilestone).filter(GoalMilestone.id == milestone_id, GoalMilestone.goal_id == goal_id).first()
    if not ms:
        raise HTTPException(status_code=404, detail="Milestone not found")
    if ms.task_id:
        return {"task_id": ms.task_id, "already_linked": True}
    t = Task(
        user_id=current_user.id,
        title=ms.title,
        description=f"Milestone from goal: {goal.title} ({ms.horizon})",
        category=goal.category,
        priority="high" if ms.horizon == "daily" else "medium",
        status="pending",
        due_date=ms.due_date or local_now().date(),
        estimated_minutes=45 if ms.horizon == "weekly" else 30,
        goal_id=goal.id,
    )
    db.add(t)
    db.flush()
    ms.task_id = t.id
    db.commit()
    return {"task_id": t.id, "already_linked": False}


@router.delete("/goals/{goal_id}", status_code=status.HTTP_200_OK)
def delete_goal(
    goal_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    goal = db.query(Goal).filter(Goal.id == goal_id, Goal.user_id == current_user.id).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    db.delete(goal)
    db.commit()
    return {"message": "Goal deleted"}
