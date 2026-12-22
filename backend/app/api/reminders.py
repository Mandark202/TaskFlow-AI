from datetime import timedelta
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database import get_db
from app.models.user import User, NotificationLog
from app.models.task import Task
from app.models.reminder import Reminder
from app.schemas.reminder import (
    ReminderCreate,
    ReminderUpdate,
    ReminderOut,
    SnoozeRequest,
    NotificationSettingsOut,
    NotificationSettingsUpdate,
    NotificationLogOut,
)
from app.services.reminder_service import get_or_create_notification_settings, process_due_reminders
from app.services.task_service import log_activity
from app.utils.datetime_utils import local_now

router = APIRouter(prefix="/api/reminders", tags=["Reminders & Notifications"])


def _to_reminder_out(rem: Reminder, title: str | None = None) -> ReminderOut:
    return ReminderOut(
        id=rem.id,
        task_id=rem.task_id,
        task_title=title if title is not None else (rem.task.title if rem.task else None),
        reminder_time=rem.reminder_time,
        notification_enabled=rem.notification_enabled,
        is_sent=rem.is_sent,
        note=rem.note,
        created_at=rem.created_at,
    )


@router.get("", response_model=List[ReminderOut])
def list_reminders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reminders = (
        db.query(Reminder)
        .join(Task, Reminder.task_id == Task.id)
        .filter(Task.user_id == current_user.id)
        .order_by(Reminder.is_sent.asc(), Reminder.reminder_time.asc())
        .all()
    )
    return [_to_reminder_out(r) for r in reminders]


@router.post("", response_model=ReminderOut, status_code=status.HTTP_201_CREATED)
def create_reminder(
    payload: ReminderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = db.query(Task).filter(Task.id == payload.task_id, Task.user_id == current_user.id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    rem = Reminder(
        task_id=task.id,
        reminder_time=payload.reminder_time,
        notification_enabled=payload.notification_enabled,
        is_sent=False,
        note=payload.note,
    )
    db.add(rem)
    db.commit()
    db.refresh(rem)
    return _to_reminder_out(rem, task.title)


@router.patch("/{reminder_id}", response_model=ReminderOut)
def update_reminder(
    reminder_id: int,
    payload: ReminderUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rem = (
        db.query(Reminder)
        .join(Task, Reminder.task_id == Task.id)
        .filter(Reminder.id == reminder_id, Task.user_id == current_user.id)
        .first()
    )
    if not rem:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found")
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(rem, k, v)
    if "reminder_time" in data:
        rem.is_sent = False
    db.commit()
    db.refresh(rem)
    return _to_reminder_out(rem)


@router.post("/{reminder_id}/snooze", response_model=ReminderOut)
def snooze_reminder(
    reminder_id: int,
    payload: SnoozeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rem = (
        db.query(Reminder)
        .join(Task, Reminder.task_id == Task.id)
        .filter(Reminder.id == reminder_id, Task.user_id == current_user.id)
        .first()
    )
    if not rem:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found")
    new_time = local_now() + timedelta(minutes=payload.minutes)
    rem.reminder_time = new_time
    rem.is_sent = False
    rem.notification_enabled = True
    log_activity(
        db,
        current_user.id,
        "snoozed",
        f"Snoozed reminder for '{rem.task.title}' by {payload.minutes} min",
        task_id=rem.task_id,
    )
    db.commit()
    db.refresh(rem)
    return _to_reminder_out(rem)


@router.delete("/{reminder_id}", status_code=status.HTTP_200_OK)
def delete_reminder(
    reminder_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rem = (
        db.query(Reminder)
        .join(Task, Reminder.task_id == Task.id)
        .filter(Reminder.id == reminder_id, Task.user_id == current_user.id)
        .first()
    )
    if not rem:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found")
    db.delete(rem)
    db.commit()
    return {"message": "Reminder deleted"}


# Notification Settings
@router.get("/settings", response_model=NotificationSettingsOut)
def get_notification_settings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_or_create_notification_settings(db, current_user.id)


@router.patch("/settings", response_model=NotificationSettingsOut)
def update_notification_settings(
    payload: NotificationSettingsUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_or_create_notification_settings(db, current_user.id)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(settings, k, v)
    db.commit()
    db.refresh(settings)
    return settings


# Pending & delivered notifications feed (polled by frontend to fire real browser notifications)
@router.get("/notifications/pending", response_model=List[NotificationLogOut])
def get_pending_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    process_due_reminders(db)
    now = local_now()
    items = (
        db.query(NotificationLog)
        .filter(
            NotificationLog.user_id == current_user.id,
            NotificationLog.is_delivered.is_(False),
            or_(NotificationLog.snoozed_until.is_(None), NotificationLog.snoozed_until <= now),
        )
        .order_by(NotificationLog.created_at.asc())
        .all()
    )
    return items


@router.get("/notifications", response_model=List[NotificationLogOut])
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(NotificationLog)
        .filter(NotificationLog.user_id == current_user.id)
        .order_by(NotificationLog.created_at.desc())
        .limit(40)
        .all()
    )


@router.post("/notifications/{notification_id}/ack", status_code=status.HTTP_200_OK)
def acknowledge_notification(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(NotificationLog)
        .filter(NotificationLog.id == notification_id, NotificationLog.user_id == current_user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    item.is_delivered = True
    item.is_read = True
    db.commit()
    return {"message": "Acknowledged"}


@router.post("/notifications/{notification_id}/snooze", response_model=NotificationLogOut)
def snooze_notification(
    notification_id: int,
    payload: SnoozeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(NotificationLog)
        .filter(NotificationLog.id == notification_id, NotificationLog.user_id == current_user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    snooze_time = local_now() + timedelta(minutes=payload.minutes)
    item.is_delivered = False
    item.is_read = False
    item.snoozed_until = snooze_time
    if item.reminder_id:
        rem = db.query(Reminder).filter(Reminder.id == item.reminder_id).first()
        if rem:
            rem.reminder_time = snooze_time
            rem.is_sent = False
    log_activity(
        db,
        current_user.id,
        "snoozed",
        f"Snoozed '{item.title}' by {payload.minutes} min",
        task_id=item.task_id,
    )
    db.commit()
    db.refresh(item)
    return item


@router.post("/notifications/read-all", status_code=status.HTTP_200_OK)
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    (
        db.query(NotificationLog)
        .filter(NotificationLog.user_id == current_user.id, NotificationLog.is_read.is_(False))
        .update({"is_read": True, "is_delivered": True})
    )
    db.commit()
    return {"message": "All notifications marked as read"}


@router.post("/notifications/test", response_model=NotificationLogOut)
def send_test_notification(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = NotificationLog(
        user_id=current_user.id,
        type="test",
        title="TaskFlow Notifications Active",
        body="Your browser reminders and daily summaries are working properly!",
        dedupe_key=f"test:{local_now().timestamp()}",
        is_delivered=False,
        is_read=False,
        created_at=local_now(),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry
