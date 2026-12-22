import math
from collections import Counter
from datetime import date, datetime, timedelta
from typing import Any, Dict, List
from sqlalchemy.orm import Session

from app.models.task import Task
from app.models.os_models import FocusSession, DailyReflection, Goal
from app.services.task_service import refresh_overdue_statuses
from app.utils.datetime_utils import local_now

XP_BY_PRIORITY = {"low": 15, "medium": 25, "high": 40}
XP_PER_REFLECTION = 20
XP_PER_FOCUS_SESSION = 20


def _compute_streaks(active_dates: set[date], today: date) -> tuple[int, int]:
    if not active_dates:
        return 0, 0

    current = 0
    cursor = today
    # Allow streak to stay alive if today has nothing yet but yesterday does
    if cursor not in active_dates and (cursor - timedelta(days=1)) in active_dates:
        cursor = cursor - timedelta(days=1)
    while cursor in active_dates:
        current += 1
        cursor -= timedelta(days=1)

    sorted_dates = sorted(active_dates)
    longest = 1
    run = 1
    for i in range(1, len(sorted_dates)):
        if (sorted_dates[i] - sorted_dates[i - 1]).days == 1:
            run += 1
            if run > longest:
                longest = run
        else:
            run = 1
    return current, longest


def get_gamification_snapshot(db: Session, user_id: int) -> Dict[str, Any]:
    refresh_overdue_statuses(db, user_id)
    today = local_now().date()
    week_start = today - timedelta(days=today.weekday())

    tasks = db.query(Task).filter(Task.user_id == user_id).all()
    sessions = db.query(FocusSession).filter(FocusSession.user_id == user_id, FocusSession.completed.is_(True)).all()
    reflections = db.query(DailyReflection).filter(DailyReflection.user_id == user_id).all()
    goals = db.query(Goal).filter(Goal.user_id == user_id).all()

    completed_tasks = [t for t in tasks if t.status == "completed"]
    high_completed = sum(1 for t in completed_tasks if t.priority == "high")

    xp_tasks = sum(XP_BY_PRIORITY.get(t.priority, 25) for t in completed_tasks)
    xp_focus = sum(max(10, int(s.duration_minutes * 0.8)) for s in sessions)
    xp_reflections = len(reflections) * XP_PER_REFLECTION
    total_xp = xp_tasks + xp_focus + xp_reflections

    level = int(math.floor(math.sqrt(total_xp / 100))) + 1
    current_level_floor = ((level - 1) ** 2) * 100
    next_level_ceil = (level ** 2) * 100
    xp_in_level = total_xp - current_level_floor
    xp_needed_for_next = max(1, next_level_ceil - current_level_floor)
    level_progress_pct = round((xp_in_level / xp_needed_for_next) * 100, 1)

    completion_dates: set[date] = {t.completed_at.date() for t in completed_tasks if t.completed_at}
    focus_dates: set[date] = {s.completed_at.date() for s in sessions if s.completed_at}
    active_dates = completion_dates | focus_dates

    current_streak, longest_streak = _compute_streaks(active_dates, today)

    total_focus_minutes = sum(s.duration_minutes for s in sessions)
    week_completed = sum(1 for t in completed_tasks if t.completed_at and t.completed_at.date() >= week_start)
    week_focus_minutes = sum(s.duration_minutes for s in sessions if s.completed_at and s.completed_at.date() >= week_start)
    week_reflections = sum(1 for r in reflections if r.reflection_date >= week_start)
    today_completed = sum(1 for t in completed_tasks if t.completed_at and t.completed_at.date() == today)

    badges = [
        {
            "id": "first_step",
            "title": "First Step",
            "description": "Complete your first task.",
            "icon": "sprout",
            "unlocked": len(completed_tasks) >= 1,
            "progress": min(1, len(completed_tasks)),
            "target": 1,
        },
        {
            "id": "streak_3",
            "title": "Momentum Spark",
            "description": "Maintain a 3-day active streak.",
            "icon": "flame",
            "unlocked": longest_streak >= 3,
            "progress": min(3, longest_streak),
            "target": 3,
        },
        {
            "id": "streak_7",
            "title": "Unstoppable Week",
            "description": "Maintain a 7-day active streak.",
            "icon": "zap",
            "unlocked": longest_streak >= 7,
            "progress": min(7, longest_streak),
            "target": 7,
        },
        {
            "id": "deep_focus",
            "title": "Deep Worker",
            "description": "Log 100 minutes in Focus Mode.",
            "icon": "timer",
            "unlocked": total_focus_minutes >= 100,
            "progress": min(100, total_focus_minutes),
            "target": 100,
        },
        {
            "id": "high_impact",
            "title": "Priority Slayer",
            "description": "Complete 5 high-priority tasks.",
            "icon": "target",
            "unlocked": high_completed >= 5,
            "progress": min(5, high_completed),
            "target": 5,
        },
        {
            "id": "reflective",
            "title": "Reflective Mind",
            "description": "Write 3 daily evening reflections.",
            "icon": "book",
            "unlocked": len(reflections) >= 3,
            "progress": min(3, len(reflections)),
            "target": 3,
        },
        {
            "id": "architect",
            "title": "Goal Architect",
            "description": "Create at least 1 long-term goal.",
            "icon": "compass",
            "unlocked": len(goals) >= 1,
            "progress": min(1, len(goals)),
            "target": 1,
        },
        {
            "id": "century",
            "title": "Century Club",
            "description": "Complete 25 tasks in TaskFlow AI.",
            "icon": "award",
            "unlocked": len(completed_tasks) >= 25,
            "progress": min(25, len(completed_tasks)),
            "target": 25,
        },
    ]

    challenges = [
        {
            "id": "weekly_tasks",
            "title": "Task Sprinter",
            "description": "Complete 10 tasks this week",
            "current": week_completed,
            "target": 10,
            "reward_xp": 150,
            "completed": week_completed >= 10,
        },
        {
            "id": "weekly_focus",
            "title": "Flow State",
            "description": "Complete 120 focus minutes this week",
            "current": week_focus_minutes,
            "target": 120,
            "reward_xp": 120,
            "completed": week_focus_minutes >= 120,
        },
        {
            "id": "weekly_reflect",
            "title": "Evening Clarity",
            "description": "Write 3 daily reflections this week",
            "current": week_reflections,
            "target": 3,
            "reward_xp": 80,
            "completed": week_reflections >= 3,
        },
    ]

    # Productivity Garden state (grows strictly from real completed work)
    garden_score = len(completed_tasks) + len(sessions) + len(reflections)
    if garden_score == 0:
        stage, stage_label = 0, "Bare Soil"
    elif garden_score < 3:
        stage, stage_label = 1, "Fresh Sprout"
    elif garden_score < 8:
        stage, stage_label = 2, "Young Sapling"
    elif garden_score < 16:
        stage, stage_label = 3, "Blooming Grove"
    elif garden_score < 30:
        stage, stage_label = 4, "Thriving Oasis"
    else:
        stage, stage_label = 5, "Zen Sanctuary"

    return {
        "total_xp": total_xp,
        "xp_breakdown": {
            "tasks": xp_tasks,
            "focus": xp_focus,
            "reflections": xp_reflections,
        },
        "level": level,
        "xp_in_level": xp_in_level,
        "xp_needed_for_next": xp_needed_for_next,
        "level_progress_pct": level_progress_pct,
        "current_streak": current_streak,
        "longest_streak": longest_streak,
        "total_completed_tasks": len(completed_tasks),
        "today_completed_tasks": today_completed,
        "total_focus_minutes": total_focus_minutes,
        "total_reflections": len(reflections),
        "badges": badges,
        "weekly_challenges": challenges,
        "garden": {
            "score": garden_score,
            "stage": stage,
            "stage_label": stage_label,
            "trees": min(6, len(completed_tasks) // 3),
            "flowers": min(12, len(completed_tasks) + len(reflections)),
            "crystals": min(8, len(sessions)),
            "today_watered": today_completed > 0 or any(
                s.completed_at and s.completed_at.date() == today for s in sessions
            ),
            "next_stage_at": [1, 3, 8, 16, 30, 50][min(stage, 5)],
        },
    }


def get_productivity_heatmap(db: Session, user_id: int, days: int = 182) -> Dict[str, Any]:
    today = local_now().date()
    start = today - timedelta(days=days - 1)

    tasks = (
        db.query(Task)
        .filter(
            Task.user_id == user_id,
            Task.status == "completed",
            Task.completed_at.isnot(None),
        )
        .all()
    )
    sessions = (
        db.query(FocusSession)
        .filter(FocusSession.user_id == user_id, FocusSession.completed.is_(True))
        .all()
    )

    task_counts: Counter[date] = Counter()
    focus_mins: Counter[date] = Counter()

    for t in tasks:
        if t.completed_at and t.completed_at.date() >= start:
            task_counts[t.completed_at.date()] += 1
    for s in sessions:
        if s.completed_at and s.completed_at.date() >= start:
            focus_mins[s.completed_at.date()] += s.duration_minutes

    entries = []
    active_days = 0
    best_day_count = 0
    for i in range(days):
        d = start + timedelta(days=i)
        c = task_counts[d]
        fm = focus_mins[d]
        score = c + (1 if fm >= 25 else 0)
        if score == 0:
            lvl = 0
        elif score == 1:
            lvl = 1
        elif score <= 3:
            lvl = 2
        elif score <= 5:
            lvl = 3
        else:
            lvl = 4
        if score > 0:
            active_days += 1
        if c > best_day_count:
            best_day_count = c
        entries.append({
            "date": d.isoformat(),
            "completed": c,
            "focus_minutes": fm,
            "level": lvl,
        })

    return {
        "start_date": start.isoformat(),
        "end_date": today.isoformat(),
        "total_completed": sum(task_counts.values()),
        "total_focus_minutes": sum(focus_mins.values()),
        "active_days": active_days,
        "best_day_count": best_day_count,
        "days": entries,
    }


def get_procrastination_insights(db: Session, user_id: int) -> Dict[str, Any]:
    refresh_overdue_statuses(db, user_id)
    today = local_now().date()
    tasks = db.query(Task).filter(Task.user_id == user_id).all()

    flagged = []
    for t in tasks:
        if t.status == "completed":
            continue
        days_overdue = (today - t.due_date).days if (t.due_date and t.due_date < today) else 0
        reschedules = t.reschedule_count or 0
        risk_score = reschedules * 3 + max(0, days_overdue) * 2 + (2 if t.priority == "high" and days_overdue > 0 else 0)
        if reschedules >= 1 or days_overdue >= 1:
            if reschedules >= 2:
                reason = f"Postponed {reschedules} times"
                tip = "Break this task into smaller 15-minute subtasks or remove ambiguity in the title."
            elif days_overdue >= 3:
                reason = f"Overdue by {days_overdue} days"
                tip = "Schedule a dedicated Focus Mode block today or realistically move it to later this week."
            else:
                reason = f"Overdue by {days_overdue} day{'s' if days_overdue != 1 else ''}" if days_overdue else "Rescheduled previously"
                tip = "Tackle this first thing during your peak energy window."
            flagged.append({
                "task_id": t.id,
                "title": t.title,
                "category": t.category,
                "priority": t.priority,
                "due_date": t.due_date.isoformat() if t.due_date else None,
                "estimated_minutes": t.estimated_minutes or 30,
                "reschedule_count": reschedules,
                "days_overdue": days_overdue,
                "risk_score": risk_score,
                "reason": reason,
                "recommendation": tip,
            })

    flagged.sort(key=lambda x: x["risk_score"], reverse=True)

    category_delays = Counter(item["category"] for item in flagged)
    top_delayed_category = category_delays.most_common(1)[0][0] if category_delays else None

    total_reschedules = sum(t.reschedule_count or 0 for t in tasks)
    return {
        "flagged_tasks": flagged[:12],
        "total_flagged": len(flagged),
        "total_reschedules": total_reschedules,
        "top_delayed_category": top_delayed_category,
        "overall_insight": (
            f"Most delays occur in '{top_delayed_category}' tasks. Try batching them into one 50-minute Focus session."
            if top_delayed_category
            else "Great discipline! You currently have no overdue or repeatedly postponed tasks."
        ),
    }
