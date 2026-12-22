import csv
import io
from datetime import datetime, date
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import or_, and_
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.models.task import Task, Subtask, ActivityLog
from app.models.reminder import Reminder
from app.schemas.task import (
    TaskCreate,
    TaskUpdate,
    TaskOut,
    SubtaskCreate,
    SubtaskUpdate,
    SubtaskOut,
    ActivityLogOut,
)
from app.services.task_service import (
    refresh_overdue_statuses,
    create_next_recurring_task,
    log_activity,
)
from app.utils.datetime_utils import local_now, is_task_overdue, parse_time_str

router = APIRouter(prefix="/api/tasks", tags=["Tasks"])


def _load_task_for_user(db: Session, task_id: int, user_id: int) -> Task:
    task = (
        db.query(Task)
        .options(selectinload(Task.subtasks), selectinload(Task.reminders))
        .filter(Task.id == task_id, Task.user_id == user_id)
        .first()
    )
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    return task


@router.get("", response_model=List[TaskOut])
def list_tasks(
    view: Optional[str] = Query(None, description="all|today|upcoming|completed|overdue|pending"),
    search: Optional[str] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    priority: Optional[str] = None,
    category: Optional[str] = None,
    due_date_from: Optional[date] = None,
    due_date_to: Optional[date] = None,
    sort_by: str = Query("due_date", pattern="^(due_date|priority|created_at|title|status)$"),
    sort_order: str = Query("asc", pattern="^(asc|desc)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    refresh_overdue_statuses(db, current_user.id)
    today = local_now().date()

    query = (
        db.query(Task)
        .options(selectinload(Task.subtasks), selectinload(Task.reminders))
        .filter(Task.user_id == current_user.id)
    )

    if view == "today":
        query = query.filter(Task.due_date == today)
    elif view == "upcoming":
        query = query.filter(Task.due_date > today, Task.status != "completed")
    elif view == "completed":
        query = query.filter(Task.status == "completed")
    elif view == "overdue":
        query = query.filter(Task.status == "overdue")
    elif view == "pending":
        query = query.filter(Task.status.in_(["pending", "in_progress"]))

    if status_filter and status_filter != "all":
        query = query.filter(Task.status == status_filter)
    if priority and priority != "all":
        query = query.filter(Task.priority == priority)
    if category and category != "all":
        query = query.filter(Task.category == category)
    if due_date_from:
        query = query.filter(Task.due_date >= due_date_from)
    if due_date_to:
        query = query.filter(Task.due_date <= due_date_to)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(Task.title.ilike(term), Task.description.ilike(term), Task.category.ilike(term))
        )

    tasks = query.all()

    priority_rank = {"high": 0, "medium": 1, "low": 2}
    reverse = sort_order == "desc"

    def sort_key(t: Task):
        if sort_by == "priority":
            return (priority_rank.get(t.priority, 3), t.due_date or date.max, t.due_time or "99:99")
        if sort_by == "created_at":
            return t.created_at
        if sort_by == "title":
            return t.title.lower()
        if sort_by == "status":
            return t.status
        # default: due_date
        return (t.due_date is None, t.due_date or date.max, t.due_time or "99:99", priority_rank.get(t.priority, 3))

    tasks.sort(key=sort_key, reverse=reverse)
    return tasks


@router.get("/categories", response_model=List[str])
def list_categories(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Task.category)
        .filter(Task.user_id == current_user.id)
        .distinct()
        .order_by(Task.category.asc())
        .all()
    )
    defaults = ["Work", "Personal", "Health", "Finance", "Learning", "Errands"]
    merged = sorted({r[0] for r in rows if r[0]}.union(defaults))
    return merged


@router.get("/activity", response_model=List[ActivityLogOut])
def list_activity(
    limit: int = Query(15, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(ActivityLog)
        .filter(ActivityLog.user_id == current_user.id)
        .order_by(ActivityLog.created_at.desc())
        .limit(limit)
        .all()
    )


@router.get("/export/csv")
def export_tasks_csv(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    refresh_overdue_statuses(db, current_user.id)
    tasks = (
        db.query(Task)
        .options(selectinload(Task.subtasks))
        .filter(Task.user_id == current_user.id)
        .order_by(Task.due_date.asc().nulls_last(), Task.created_at.desc())
        .all()
    )

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "ID",
        "Title",
        "Description",
        "Category",
        "Priority",
        "Status",
        "Due Date",
        "Due Time",
        "Recurring",
        "Recurrence Type",
        "Subtasks (Done/Total)",
        "Created At",
        "Completed At",
    ])

    for t in tasks:
        done_sub = sum(1 for s in t.subtasks if s.is_completed)
        writer.writerow([
            t.id,
            t.title,
            t.description or "",
            t.category,
            t.priority,
            t.status,
            t.due_date.isoformat() if t.due_date else "",
            t.due_time or "",
            "Yes" if t.is_recurring else "No",
            t.recurrence_type or "",
            f"{done_sub}/{len(t.subtasks)}",
            t.created_at.isoformat(sep=" ", timespec="seconds"),
            t.completed_at.isoformat(sep=" ", timespec="seconds") if t.completed_at else "",
        ])

    output.seek(0)
    filename = f"taskflow_tasks_{local_now().strftime('%Y%m%d')}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task_status = payload.status
    if task_status == "completed":
        completed_at = local_now()
    else:
        completed_at = None
        if is_task_overdue(payload.due_date, payload.due_time, task_status):
            task_status = "overdue"

    task = Task(
        user_id=current_user.id,
        title=payload.title.strip(),
        description=payload.description.strip() if payload.description else None,
        category=payload.category.strip() or "Personal",
        priority=payload.priority,
        status=task_status,
        due_date=payload.due_date,
        due_time=payload.due_time,
        is_recurring=payload.is_recurring,
        recurrence_type=payload.recurrence_type if payload.is_recurring else None,
        estimated_minutes=payload.estimated_minutes,
        completed_at=completed_at,
    )
    db.add(task)
    db.flush()

    for idx, sub_title in enumerate(payload.subtasks):
        if sub_title and sub_title.strip():
            db.add(Subtask(task_id=task.id, title=sub_title.strip(), position=idx))

    if payload.reminder_time is not None:
        db.add(Reminder(
            task_id=task.id,
            reminder_time=payload.reminder_time,
            notification_enabled=True,
            is_sent=False,
        ))
    elif payload.due_date and payload.due_time and task_status != "completed":
        parsed_t = parse_time_str(payload.due_time)
        if parsed_t:
            due_dt = datetime.combine(payload.due_date, parsed_t)
            if due_dt > local_now():
                db.add(Reminder(
                    task_id=task.id,
                    reminder_time=due_dt,
                    notification_enabled=True,
                    is_sent=False,
                    note="Due time reminder",
                ))

    log_activity(db, current_user.id, "created", f"Created task '{task.title}'", task_id=task.id)
    db.commit()
    return _load_task_for_user(db, task.id, current_user.id)


@router.get("/{task_id}", response_model=TaskOut)
def get_task(
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    refresh_overdue_statuses(db, current_user.id)
    return _load_task_for_user(db, task_id, current_user.id)


@router.patch("/{task_id}", response_model=TaskOut)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _load_task_for_user(db, task_id, current_user.id)
    prev_status = task.status
    prev_due_date = task.due_date
    data = payload.model_dump(exclude_unset=True)
    reminder_time = data.pop("reminder_time", None)

    for key, value in data.items():
        if key == "title" and value is not None:
            setattr(task, key, value.strip())
        elif key == "description":
            setattr(task, key, value.strip() if value else None)
        elif key == "category" and value is not None:
            setattr(task, key, value.strip() or "Personal")
        else:
            setattr(task, key, value)

    if (
        "due_date" in data
        and prev_due_date is not None
        and task.due_date is not None
        and task.due_date > prev_due_date
        and task.status != "completed"
    ):
        task.reschedule_count = (task.reschedule_count or 0) + 1

    if not task.is_recurring:
        task.recurrence_type = None

    if task.status == "completed" and prev_status != "completed":
        task.completed_at = local_now()
        log_activity(db, current_user.id, "completed", f"Completed task '{task.title}'", task_id=task.id)
        if task.is_recurring and task.recurrence_type:
            create_next_recurring_task(db, task)
    elif task.status != "completed":
        task.completed_at = None
        if is_task_overdue(task.due_date, task.due_time, task.status):
            task.status = "overdue"
        elif task.status == "overdue" and not is_task_overdue(task.due_date, task.due_time, "pending"):
            task.status = "pending"
        if prev_status == "completed":
            log_activity(db, current_user.id, "reopened", f"Reopened task '{task.title}'", task_id=task.id)
        else:
            log_activity(db, current_user.id, "updated", f"Updated task '{task.title}'", task_id=task.id)

    if reminder_time is not None:
        existing_rem = (
            db.query(Reminder)
            .filter(Reminder.task_id == task.id, Reminder.is_sent.is_(False))
            .order_by(Reminder.reminder_time.asc())
            .first()
        )
        if existing_rem:
            existing_rem.reminder_time = reminder_time
            existing_rem.notification_enabled = True
        else:
            db.add(Reminder(
                task_id=task.id,
                reminder_time=reminder_time,
                notification_enabled=True,
                is_sent=False,
            ))

    db.commit()
    return _load_task_for_user(db, task.id, current_user.id)


@router.post("/{task_id}/toggle-complete", response_model=TaskOut)
def toggle_complete(
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _load_task_for_user(db, task_id, current_user.id)
    if task.status == "completed":
        task.completed_at = None
        task.status = "overdue" if is_task_overdue(task.due_date, task.due_time, "pending") else "pending"
        log_activity(db, current_user.id, "reopened", f"Marked '{task.title}' as incomplete", task_id=task.id)
    else:
        task.status = "completed"
        task.completed_at = local_now()
        log_activity(db, current_user.id, "completed", f"Completed '{task.title}'", task_id=task.id)
        if task.is_recurring and task.recurrence_type:
            create_next_recurring_task(db, task)
    db.commit()
    return _load_task_for_user(db, task.id, current_user.id)


@router.delete("/{task_id}", status_code=status.HTTP_200_OK)
def delete_task(
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _load_task_for_user(db, task_id, current_user.id)
    title = task.title
    db.delete(task)
    log_activity(db, current_user.id, "deleted", f"Deleted task '{title}'")
    db.commit()
    return {"message": "Task deleted successfully"}


# Subtasks
@router.post("/{task_id}/subtasks", response_model=SubtaskOut, status_code=status.HTTP_201_CREATED)
def add_subtask(
    task_id: int,
    payload: SubtaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _load_task_for_user(db, task_id, current_user.id)
    subtask = Subtask(
        task_id=task.id,
        title=payload.title.strip(),
        position=payload.position if payload.position else len(task.subtasks),
    )
    db.add(subtask)
    db.commit()
    db.refresh(subtask)
    return subtask


@router.patch("/{task_id}/subtasks/{subtask_id}", response_model=SubtaskOut)
def update_subtask(
    task_id: int,
    subtask_id: int,
    payload: SubtaskUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _load_task_for_user(db, task_id, current_user.id)
    subtask = db.query(Subtask).filter(Subtask.id == subtask_id, Subtask.task_id == task_id).first()
    if not subtask:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subtask not found")
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(subtask, k, v.strip() if (k == "title" and isinstance(v, str)) else v)
    db.commit()
    db.refresh(subtask)
    return subtask


@router.delete("/{task_id}/subtasks/{subtask_id}", status_code=status.HTTP_200_OK)
def delete_subtask(
    task_id: int,
    subtask_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _load_task_for_user(db, task_id, current_user.id)
    subtask = db.query(Subtask).filter(Subtask.id == subtask_id, Subtask.task_id == task_id).first()
    if not subtask:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subtask not found")
    db.delete(subtask)
    db.commit()
    return {"message": "Subtask deleted"}
