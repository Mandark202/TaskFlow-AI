import logging
from datetime import datetime, timedelta
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.user import User, NotificationSettings, NotificationLog
from app.models.task import Task
from app.models.reminder import Reminder
from app.services.task_service import refresh_overdue_statuses, log_activity
from app.utils.datetime_utils import local_now, parse_time_str

logger = logging.getLogger(__name__)


def _create_notification_once(
    db: Session,
    user_id: int,
    notif_type: str,
    title: str,
    body: str,
    dedupe_key: str,
    task_id: int | None = None,
    reminder_id: int | None = None,
) -> NotificationLog | None:
    existing = (
        db.query(NotificationLog)
        .filter(NotificationLog.user_id == user_id, NotificationLog.dedupe_key == dedupe_key)
        .first()
    )
    if existing:
        return None
    entry = NotificationLog(
        user_id=user_id,
        task_id=task_id,
        reminder_id=reminder_id,
        type=notif_type,
        title=title[:200],
        body=body,
        dedupe_key=dedupe_key,
        is_delivered=False,
        is_read=False,
        created_at=local_now(),
    )
    db.add(entry)
    return entry


def get_or_create_notification_settings(db: Session, user_id: int) -> NotificationSettings:
    settings = db.query(NotificationSettings).filter(NotificationSettings.user_id == user_id).first()
    if not settings:
        settings = NotificationSettings(user_id=user_id)
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings


def process_due_reminders(db: Session) -> int:
    """Scan due reminders, overdue tasks, daily reminders, and morning/evening summaries."""
    now = local_now()
    today = now.date()
    created_count = 0

    # 1. Refresh overdue statuses across all users
    refresh_overdue_statuses(db)

    # 2. Due task reminders
    due_reminders = (
        db.query(Reminder)
        .join(Task, Reminder.task_id == Task.id)
        .filter(
            Reminder.notification_enabled.is_(True),
            Reminder.is_sent.is_(False),
            Reminder.reminder_time <= now,
            Task.status != "completed",
        )
        .all()
    )

    for rem in due_reminders:
        task = rem.task
        settings = get_or_create_notification_settings(db, task.user_id)
        if not settings.browser_notifications_enabled:
            continue

        body_parts = []
        if task.due_date:
            time_part = f" at {task.due_time}" if task.due_time else ""
            body_parts.append(f"Due {task.due_date.isoformat()}{time_part}")
        if rem.note:
            body_parts.append(rem.note)
        body = " • ".join(body_parts) if body_parts else f"Priority: {task.priority.capitalize()} task needs attention."

        entry = _create_notification_once(
            db=db,
            user_id=task.user_id,
            notif_type="task_reminder",
            title=f"Reminder: {task.title}",
            body=body,
            dedupe_key=f"rem:{rem.id}:{rem.reminder_time.strftime('%Y%m%d%H%M')}",
            task_id=task.id,
            reminder_id=rem.id,
        )
        rem.is_sent = True
        if entry:
            created_count += 1
            log_activity(db, task.user_id, "reminder_sent", f"Reminder triggered for '{task.title}'", task_id=task.id)

    # 3. Per-user scheduled summaries & overdue alerts
    users = db.query(User).all()
    for user in users:
        settings = get_or_create_notification_settings(db, user.id)
        if not settings.browser_notifications_enabled:
            continue

        # Overdue alerts (at most once per task per day)
        if settings.overdue_alerts_enabled:
            overdue_tasks = (
                db.query(Task)
                .filter(Task.user_id == user.id, Task.status == "overdue")
                .all()
            )
            for task in overdue_tasks:
                due_info = f" (was due {task.due_date.isoformat()}{' ' + task.due_time if task.due_time else ''})" if task.due_date else ""
                entry = _create_notification_once(
                    db=db,
                    user_id=user.id,
                    notif_type="overdue",
                    title=f"Overdue: {task.title}",
                    body=f"This {task.priority}-priority task is overdue{due_info}.",
                    dedupe_key=f"overdue:{task.id}:{today.isoformat()}",
                    task_id=task.id,
                )
                if entry:
                    created_count += 1

        # Morning pending-task summary
        if settings.morning_summary_enabled and settings.last_morning_summary_date != today:
            t = parse_time_str(settings.morning_summary_time)
            if t and now >= datetime.combine(today, t):
                today_pending = (
                    db.query(Task)
                    .filter(Task.user_id == user.id, Task.due_date == today, Task.status != "completed")
                    .count()
                )
                overdue_cnt = (
                    db.query(Task)
                    .filter(Task.user_id == user.id, Task.status == "overdue")
                    .count()
                )
                if today_pending > 0 or overdue_cnt > 0:
                    entry = _create_notification_once(
                        db=db,
                        user_id=user.id,
                        notif_type="morning_summary",
                        title="Good morning! Your daily plan",
                        body=f"You have {today_pending} task(s) due today and {overdue_cnt} overdue.",
                        dedupe_key=f"morning:{today.isoformat()}",
                    )
                    if entry:
                        created_count += 1
                settings.last_morning_summary_date = today

        # Daily unfinished reminder
        if settings.daily_reminder_enabled and settings.last_daily_reminder_date != today:
            t = parse_time_str(settings.daily_reminder_time)
            if t and now >= datetime.combine(today, t):
                remaining = (
                    db.query(Task)
                    .filter(Task.user_id == user.id, Task.status != "completed")
                    .count()
                )
                if remaining > 0:
                    entry = _create_notification_once(
                        db=db,
                        user_id=user.id,
                        notif_type="daily_reminder",
                        title="Daily TaskFlow Check-in",
                        body=f"You still have {remaining} unfinished task(s). Stay focused and check off your top priority!",
                        dedupe_key=f"daily:{today.isoformat()}",
                    )
                    if entry:
                        created_count += 1
                settings.last_daily_reminder_date = today

        # Evening completion summary
        if settings.evening_summary_enabled and settings.last_evening_summary_date != today:
            t = parse_time_str(settings.evening_summary_time)
            if t and now >= datetime.combine(today, t):
                start_of_day = datetime.combine(today, datetime.min.time())
                completed_today = (
                    db.query(Task)
                    .filter(
                        Task.user_id == user.id,
                        Task.status == "completed",
                        Task.completed_at.isnot(None),
                        Task.completed_at >= start_of_day,
                    )
                    .count()
                )
                pending_today = (
                    db.query(Task)
                    .filter(Task.user_id == user.id, Task.due_date == today, Task.status != "completed")
                    .count()
                )
                entry = _create_notification_once(
                    db=db,
                    user_id=user.id,
                    notif_type="evening_summary",
                    title="Evening Wrap-up",
                    body=f"Great work! You completed {completed_today} task(s) today. {pending_today} task(s) due today remain.",
                    dedupe_key=f"evening:{today.isoformat()}",
                )
                if entry:
                    created_count += 1
                settings.last_evening_summary_date = today

    if created_count > 0 or due_reminders:
        db.commit()
    return created_count


def scheduled_reminder_job() -> None:
    db = SessionLocal()
    try:
        count = process_due_reminders(db)
        if count > 0:
            logger.info("Reminder scheduler created %s notification(s)", count)
    except Exception:
        logger.exception("Error while running scheduled reminder job")
        db.rollback()
    finally:
        db.close()
