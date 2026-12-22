from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict


class ReminderCreate(BaseModel):
    task_id: int
    reminder_time: datetime
    notification_enabled: bool = True
    note: Optional[str] = Field(None, max_length=200)


class ReminderUpdate(BaseModel):
    reminder_time: Optional[datetime] = None
    notification_enabled: Optional[bool] = None
    is_sent: Optional[bool] = None
    note: Optional[str] = Field(None, max_length=200)


class ReminderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    task_id: int
    task_title: Optional[str] = None
    reminder_time: datetime
    notification_enabled: bool
    is_sent: bool
    note: Optional[str] = None
    created_at: datetime


class SnoozeRequest(BaseModel):
    minutes: int = Field(default=15, ge=1, le=1440)


class NotificationSettingsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    browser_notifications_enabled: bool
    daily_reminder_enabled: bool
    daily_reminder_time: str
    morning_summary_enabled: bool
    morning_summary_time: str
    evening_summary_enabled: bool
    evening_summary_time: str
    overdue_alerts_enabled: bool
    default_snooze_minutes: int
    default_lead_minutes: int
    sound_enabled: bool


class NotificationSettingsUpdate(BaseModel):
    browser_notifications_enabled: Optional[bool] = None
    daily_reminder_enabled: Optional[bool] = None
    daily_reminder_time: Optional[str] = Field(None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    morning_summary_enabled: Optional[bool] = None
    morning_summary_time: Optional[str] = Field(None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    evening_summary_enabled: Optional[bool] = None
    evening_summary_time: Optional[str] = Field(None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    overdue_alerts_enabled: Optional[bool] = None
    default_snooze_minutes: Optional[int] = Field(None, ge=1, le=240)
    default_lead_minutes: Optional[int] = Field(None, ge=0, le=1440)
    sound_enabled: Optional[bool] = None


class NotificationLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    task_id: Optional[int] = None
    reminder_id: Optional[int] = None
    type: str
    title: str
    body: str
    is_delivered: bool
    is_read: bool
    snoozed_until: Optional[datetime] = None
    created_at: datetime
