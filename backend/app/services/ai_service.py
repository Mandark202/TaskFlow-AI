import json
import re
from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional
import httpx

from app.config import get_settings
from app.models.task import Task
from app.utils.datetime_utils import local_now

settings = get_settings()


async def call_llm(system_prompt: str, user_prompt: str, json_mode: bool = False) -> tuple[Optional[str], str]:
    """
    Calls the configured real AI provider (Gemini or OpenAI) securely from the backend.
    Returns (text_or_none, provider_name). Never fakes an AI response when no key is set.
    """
    provider = settings.ai_provider
    if provider == "none":
        return None, "none"

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            if provider == "gemini":
                url = (
                    f"https://generativelanguage.googleapis.com/v1beta/models/"
                    f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
                )
                payload: Dict[str, Any] = {
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                    "generationConfig": {"temperature": 0.4},
                }
                if json_mode:
                    payload["generationConfig"]["responseMimeType"] = "application/json"
                resp = await client.post(url, json=payload)
                resp.raise_for_status()
                data = resp.json()
                text = (
                    data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                    .get("text", "")
                    .strip()
                )
                return (text or None), "gemini"

            if provider == "openai":
                url = "https://api.openai.com/v1/chat/completions"
                headers = {"Authorization": f"Bearer {settings.OPENAI_API_KEY}"}
                payload = {
                    "model": settings.OPENAI_MODEL,
                    "temperature": 0.4,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                }
                if json_mode:
                    payload["response_format"] = {"type": "json_object"}
                resp = await client.post(url, headers=headers, json=payload)
                resp.raise_for_status()
                data = resp.json()
                text = data["choices"][0]["message"]["content"].strip()
                return (text or None), "openai"
    except Exception as exc:
        raise RuntimeError(f"AI provider ({provider}) request failed: {exc}") from exc

    return None, "none"


def build_algorithmic_daily_plan(tasks: List[Task], work_start_hour: int = 9, work_end_hour: int = 18) -> Dict[str, Any]:
    """
    Deterministic priority + deadline + duration optimizer used when planning tasks
    (and as a transparent mathematical baseline when no LLM API key is configured).
    """
    today = local_now().date()
    priority_weight = {"high": 0, "medium": 1, "low": 2}

    active = [t for t in tasks if t.status != "completed"]

    def sort_key(t: Task):
        overdue_rank = 0 if (t.status == "overdue" or (t.due_date and t.due_date < today)) else 1
        due_today_rank = 0 if t.due_date == today else 1
        return (
            overdue_rank,
            due_today_rank,
            priority_weight.get(t.priority, 3),
            t.due_date or date.max,
            t.estimated_minutes or 30,
        )

    ordered = sorted(active, key=sort_key)

    now = local_now()
    start_dt = datetime.combine(today, datetime.min.time()).replace(hour=work_start_hour, minute=0)
    if now > start_dt and now.hour < work_end_hour:
        # Round up to nearest 15-minute slot
        minute = ((now.minute + 14) // 15) * 15
        start_dt = now.replace(minute=0, second=0, microsecond=0) + timedelta(minutes=minute)

    end_limit = datetime.combine(today, datetime.min.time()).replace(hour=work_end_hour, minute=0)
    cursor = start_dt

    blocks = []
    deferred = []

    for task in ordered:
        duration = max(15, min(180, task.estimated_minutes or 30))
        block_end = cursor + timedelta(minutes=duration)
        if block_end > end_limit:
            deferred.append({
                "task_id": task.id,
                "title": task.title,
                "priority": task.priority,
                "estimated_minutes": duration,
                "reason": "Exceeds today's available focus window",
            })
            continue

        reason_bits = []
        if task.status == "overdue":
            reason_bits.append("overdue")
        elif task.due_date == today:
            reason_bits.append("due today")
        reason_bits.append(f"{task.priority} priority")

        blocks.append({
            "task_id": task.id,
            "title": task.title,
            "category": task.category,
            "priority": task.priority,
            "start_time": cursor.strftime("%H:%M"),
            "end_time": block_end.strftime("%H:%M"),
            "duration_minutes": duration,
            "reason": ", ".join(reason_bits).capitalize(),
        })
        # Insert 10-minute recovery buffer after blocks >= 45m, 5m otherwise
        cursor = block_end + timedelta(minutes=10 if duration >= 45 else 5)

    total_minutes = sum(b["duration_minutes"] for b in blocks)
    return {
        "date": today.isoformat(),
        "total_planned_minutes": total_minutes,
        "blocks": blocks,
        "deferred": deferred,
    }


def build_reschedule_suggestions(tasks: List[Task]) -> List[Dict[str, Any]]:
    """Recommend realistic new dates/times for overdue or unfinished past tasks without modifying anything."""
    today = local_now().date()
    priority_rank = {"high": 0, "medium": 1, "low": 2}

    candidates = [
        t for t in tasks
        if t.status != "completed" and (t.status == "overdue" or (t.due_date and t.due_date < today))
    ]
    candidates.sort(key=lambda t: (priority_rank.get(t.priority, 3), t.due_date or date.min))

    suggestions = []
    # Spread load gently: max 2 high/medium tasks per day
    slot_times = ["09:30", "11:30", "14:30", "16:30"]
    for idx, task in enumerate(candidates):
        day_offset = idx // 3
        suggested_date = today + timedelta(days=day_offset)
        suggested_time = slot_times[idx % len(slot_times)]
        reason = (
            "High priority overdue — recommended for earliest available slot today."
            if (task.priority == "high" and day_offset == 0)
            else f"Balanced onto {suggested_date.strftime('%b %d')} to prevent daily overload."
        )
        suggestions.append({
            "task_id": task.id,
            "title": task.title,
            "priority": task.priority,
            "category": task.category,
            "current_due_date": task.due_date.isoformat() if task.due_date else None,
            "current_due_time": task.due_time,
            "suggested_due_date": suggested_date.isoformat(),
            "suggested_due_time": suggested_time,
            "reason": reason,
        })
    return suggestions


def parse_voice_task_fallback(transcript: str) -> Dict[str, Any]:
    """Deterministic NLP parser for spoken task instructions when no LLM API key is configured."""
    text = transcript.strip()
    lower = text.lower()
    today = local_now().date()

    # Priority
    priority = "medium"
    if any(w in lower for w in ["urgent", "high priority", "asap", "critical", "important"]):
        priority = "high"
    elif any(w in lower for w in ["low priority", "whenever", "someday", "no rush"]):
        priority = "low"

    # Date
    due_date: Optional[date] = today
    if "day after tomorrow" in lower:
        due_date = today + timedelta(days=2)
    elif "tomorrow" in lower:
        due_date = today + timedelta(days=1)
    elif "next week" in lower:
        due_date = today + timedelta(days=7)
    elif "today" in lower:
        due_date = today
    else:
        weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
        for i, wd in enumerate(weekdays):
            if f"next {wd}" in lower or f"on {wd}" in lower or wd in lower:
                delta = (i - today.weekday()) % 7
                if delta == 0:
                    delta = 7
                due_date = today + timedelta(days=delta)
                break

    # Time (e.g. "at 5 pm", "at 14:30", "at 9:15am")
    due_time: Optional[str] = None
    m = re.search(r"\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b", lower)
    if m:
        h = int(m.group(1))
        mins = int(m.group(2) or 0)
        ampm = m.group(3)
        if ampm == "pm" and h < 12:
            h += 12
        if ampm == "am" and h == 12:
            h = 0
        if 0 <= h <= 23 and 0 <= mins <= 59:
            due_time = f"{h:02d}:{mins:02d}"
    else:
        m24 = re.search(r"\b(?:at\s+)([01]?\d|2[0-3]):([0-5]\d)\b", lower)
        if m24:
            due_time = f"{int(m24.group(1)):02d}:{m24.group(2)}"

    # Category heuristics
    category = "Personal"
    if any(w in lower for w in ["meeting", "report", "email", "client", "project", "deadline", "standup", "code"]):
        category = "Work"
    elif any(w in lower for w in ["gym", "workout", "run", "doctor", "dentist", "meditate", "water"]):
        category = "Health"
    elif any(w in lower for w in ["bill", "invoice", "tax", "bank", "rent", "pay"]):
        category = "Finance"
    elif any(w in lower for w in ["study", "read", "course", "learn", "practice"]):
        category = "Learning"
    elif any(w in lower for w in ["buy", "groceries", "pick up", "shop", "errand"]):
        category = "Errands"

    # Clean title
    cleaned = re.sub(
        r"\b(remind me to|add a task to|create a task to|schedule|please|high priority|low priority|urgent|asap|tomorrow|today|day after tomorrow|next week)\b",
        "",
        text,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(r"\b(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" ,.-")
    title = (cleaned[:1].upper() + cleaned[1:]) if cleaned else text[:120]

    return {
        "title": title[:200],
        "description": f"Created via voice: \"{text}\"",
        "category": category,
        "priority": priority,
        "due_date": due_date.isoformat() if due_date else None,
        "due_time": due_time,
        "estimated_minutes": 30,
        "reminder_time": f"{due_date.isoformat()}T{due_time}:00" if (due_date and due_time) else None,
        "mode": "nlp-parser",
    }
