from datetime import datetime
from typing import Optional
from sqlalchemy.orm import Session

from app.models.task import Task, Subtask, ActivityLog
from app.models.reminder import Reminder
from app.utils.datetime_utils import local_now, is_task_overdue, next_recurrence_date, parse_time_str


def log_activity(db: Session, user_id: int, action: str, message: str, task_id: Optional[int] = None) -> None:
    entry = ActivityLog(
        user_id=user_id,
        task_id=task_id,
        action=action,
        message=message[:300],
        created_at=local_now(),
    )
    db.add(entry)


def refresh_overdue_statuses(db: Session, user_id: Optional[int] = None) -> int:
    """Automatically update non-completed tasks to overdue if past due date/time."""
    query = db.query(Task).filter(Task.status.in_(["pending", "in_progress"]), Task.due_date.isnot(None))
    if user_id is not None:
        query = query.filter(Task.user_id == user_id)

    tasks = query.all()
    changed = 0
    for task in tasks:
        if is_task_overdue(task.due_date, task.due_time, task.status):
            task.status = "overdue"
            changed += 1

    if changed > 0:
        db.commit()
    return changed


def create_next_recurring_task(db: Session, completed_task: Task) -> Optional[Task]:
    """When a recurring task is completed, generate its next scheduled occurrence."""
    if not completed_task.is_recurring or not completed_task.recurrence_type:
        return None

    base_date = completed_task.due_date or local_now().date()
    next_date = next_recurrence_date(base_date, completed_task.recurrence_type)

    new_task = Task(
        user_id=completed_task.user_id,
        title=completed_task.title,
        description=completed_task.description,
        category=completed_task.category,
        priority=completed_task.priority,
        status="pending",
        due_date=next_date,
        due_time=completed_task.due_time,
        is_recurring=True,
        recurrence_type=completed_task.recurrence_type,
    )
    db.add(new_task)
    db.flush()

    for sub in completed_task.subtasks:
        db.add(Subtask(
            task_id=new_task.id,
            title=sub.title,
            is_completed=False,
            position=sub.position,
        ))

    if completed_task.due_time:
        parsed_t = parse_time_str(completed_task.due_time)
        if parsed_t:
            reminder_dt = datetime.combine(next_date, parsed_t)
            db.add(Reminder(
                task_id=new_task.id,
                reminder_time=reminder_dt,
                notification_enabled=True,
                is_sent=False,
                note=f"Recurring ({completed_task.recurrence_type}) reminder",
            ))

    log_activity(
        db,
        completed_task.user_id,
        "created",
        f"Scheduled next {completed_task.recurrence_type} task: {new_task.title} ({next_date.isoformat()})",
        task_id=new_task.id,
    )
    return new_task
