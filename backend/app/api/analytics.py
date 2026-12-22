from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.models.task import Task, ActivityLog
from app.schemas.analytics import (
    DashboardStats,
    AnalyticsResponse,
    DailyPoint,
    PeriodPoint,
    BreakdownPoint,
    DayOfWeekPoint,
)
from app.services.task_service import refresh_overdue_statuses
from app.utils.datetime_utils import local_now

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/dashboard", response_model=DashboardStats)
def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    refresh_overdue_statuses(db, current_user.id)
    today = local_now().date()

    all_tasks = (
        db.query(Task)
        .options(selectinload(Task.subtasks), selectinload(Task.reminders))
        .filter(Task.user_id == current_user.id)
        .all()
    )

    total_tasks = len(all_tasks)
    completed_tasks = sum(1 for t in all_tasks if t.status == "completed")
    pending_tasks = sum(1 for t in all_tasks if t.status == "pending")
    in_progress_tasks = sum(1 for t in all_tasks if t.status == "in_progress")
    overdue_tasks = sum(1 for t in all_tasks if t.status == "overdue")

    today_tasks = [t for t in all_tasks if t.due_date == today]
    today_total = len(today_tasks)
    today_completed = sum(1 for t in today_tasks if t.status == "completed")

    # Daily productivity uses today's tasks if any exist; otherwise overall completion ratio
    if today_total > 0:
        productivity_pct = round((today_completed / today_total) * 100, 1)
    elif total_tasks > 0:
        productivity_pct = round((completed_tasks / total_tasks) * 100, 1)
    else:
        productivity_pct = 0.0

    priority_rank = {"high": 0, "medium": 1, "low": 2}
    today_tasks.sort(key=lambda t: (t.status == "completed", priority_rank.get(t.priority, 3), t.due_time or "99:99"))

    upcoming_tasks = [t for t in all_tasks if t.due_date and t.due_date > today and t.status != "completed"]
    upcoming_tasks.sort(key=lambda t: (t.due_date, t.due_time or "99:99"))
    upcoming_tasks = upcoming_tasks[:6]

    recent_activity = (
        db.query(ActivityLog)
        .filter(ActivityLog.user_id == current_user.id)
        .order_by(ActivityLog.created_at.desc())
        .limit(8)
        .all()
    )

    return DashboardStats(
        total_tasks=total_tasks,
        completed_tasks=completed_tasks,
        pending_tasks=pending_tasks,
        in_progress_tasks=in_progress_tasks,
        overdue_tasks=overdue_tasks,
        today_total=today_total,
        today_completed=today_completed,
        productivity_percentage=productivity_pct,
        today_tasks=today_tasks,
        upcoming_tasks=upcoming_tasks,
        recent_activity=recent_activity,
    )


@router.get("/overview", response_model=AnalyticsResponse)
def get_analytics_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    refresh_overdue_statuses(db, current_user.id)
    today = local_now().date()
    tasks = db.query(Task).filter(Task.user_id == current_user.id).all()

    total_tasks = len(tasks)
    completed_tasks = sum(1 for t in tasks if t.status == "completed")
    pending_tasks = sum(1 for t in tasks if t.status == "pending")
    in_progress_tasks = sum(1 for t in tasks if t.status == "in_progress")
    overdue_tasks = sum(1 for t in tasks if t.status == "overdue")
    completion_rate = round((completed_tasks / total_tasks) * 100, 1) if total_tasks > 0 else 0.0

    # Daily completion (last 14 days)
    daily_completed_map: Counter[date] = Counter()
    daily_created_map: Counter[date] = Counter()
    dow_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    dow_completed: Counter[str] = Counter()

    for t in tasks:
        if t.created_at:
            daily_created_map[t.created_at.date()] += 1
        if t.status == "completed" and t.completed_at:
            c_date = t.completed_at.date()
            daily_completed_map[c_date] += 1
            dow_completed[dow_names[c_date.weekday()]] += 1

    daily_completion = []
    for offset in range(13, -1, -1):
        d = today - timedelta(days=offset)
        comp = daily_completed_map[d]
        pend_for_day = sum(
            1 for t in tasks
            if t.due_date == d and t.status != "completed"
        )
        daily_completion.append(
            DailyPoint(
                date=d.isoformat(),
                label=d.strftime("%b %d"),
                completed=comp,
                pending=pend_for_day,
                created=daily_created_map[d],
            )
        )

    # Weekly productivity (last 6 weeks)
    weekly_productivity = []
    start_of_this_week = today - timedelta(days=today.weekday())
    for w in range(5, -1, -1):
        ws = start_of_this_week - timedelta(weeks=w)
        we = ws + timedelta(days=6)
        w_tasks = [t for t in tasks if (t.due_date and ws <= t.due_date <= we) or (t.completed_at and ws <= t.completed_at.date() <= we)]
        w_completed = sum(1 for t in w_tasks if t.status == "completed")
        w_total = len(w_tasks)
        rate = round((w_completed / w_total) * 100, 1) if w_total > 0 else 0.0
        weekly_productivity.append(
            PeriodPoint(
                label=f"{ws.strftime('%b %d')}",
                completed=w_completed,
                total=w_total,
                completion_rate=rate,
            )
        )

    # Monthly productivity (last 6 months)
    monthly_productivity = []
    for m in range(5, -1, -1):
        year = today.year
        month = today.month - m
        while month <= 0:
            month += 12
            year -= 1
        m_tasks = [
            t for t in tasks
            if (t.due_date and t.due_date.year == year and t.due_date.month == month)
            or (t.completed_at and t.completed_at.year == year and t.completed_at.month == month)
        ]
        m_comp = sum(1 for t in m_tasks if t.status == "completed")
        m_total = len(m_tasks)
        rate = round((m_comp / m_total) * 100, 1) if m_total > 0 else 0.0
        label = date(year, month, 1).strftime("%b %Y")
        monthly_productivity.append(
            PeriodPoint(label=label, completed=m_comp, total=m_total, completion_rate=rate)
        )

    # Streak
    streak = 0
    check_day = today
    while daily_completed_map[check_day] > 0:
        streak += 1
        check_day -= timedelta(days=1)

    productive_days = [DayOfWeekPoint(day=d, completed=dow_completed[d]) for d in dow_names]
    best_day_entry = max(productive_days, key=lambda x: x.completed) if productive_days else None
    most_productive_day = best_day_entry.day if (best_day_entry and best_day_entry.completed > 0) else "—"

    status_breakdown = [
        BreakdownPoint(name="Completed", value=completed_tasks),
        BreakdownPoint(name="Pending", value=pending_tasks),
        BreakdownPoint(name="In Progress", value=in_progress_tasks),
        BreakdownPoint(name="Overdue", value=overdue_tasks),
    ]

    prio_counter = Counter(t.priority.capitalize() for t in tasks)
    priority_breakdown = [
        BreakdownPoint(name=p, value=prio_counter.get(p, 0))
        for p in ["High", "Medium", "Low"]
    ]

    cat_counter = Counter(t.category for t in tasks)
    category_breakdown = [
        BreakdownPoint(name=k, value=v)
        for k, v in cat_counter.most_common(8)
    ]

    return AnalyticsResponse(
        total_tasks=total_tasks,
        completed_tasks=completed_tasks,
        pending_tasks=pending_tasks,
        in_progress_tasks=in_progress_tasks,
        overdue_tasks=overdue_tasks,
        completion_rate=completion_rate,
        current_streak_days=streak,
        most_productive_day=most_productive_day,
        daily_completion=daily_completion,
        weekly_productivity=weekly_productivity,
        monthly_productivity=monthly_productivity,
        status_breakdown=status_breakdown,
        priority_breakdown=priority_breakdown,
        category_breakdown=category_breakdown,
        productive_days=productive_days,
    )
