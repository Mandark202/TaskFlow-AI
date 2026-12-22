from datetime import datetime, date
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict, field_validator


class SubtaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    position: int = 0


class SubtaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    is_completed: Optional[bool] = None
    position: Optional[int] = None


class SubtaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    task_id: int
    title: str
    is_completed: bool
    position: int
    created_at: datetime


class ReminderInline(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    task_id: int
    reminder_time: datetime
    notification_enabled: bool
    is_sent: bool
    note: Optional[str] = None
    created_at: datetime


class TaskBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = Field(None, max_length=4000)
    category: str = Field(default="Personal", min_length=1, max_length=60)
    priority: str = Field(default="medium", pattern="^(low|medium|high)$")
    status: str = Field(default="pending", pattern="^(pending|in_progress|completed|overdue)$")
    due_date: Optional[date] = None
    due_time: Optional[str] = Field(None, max_length=10)
    is_recurring: bool = False
    recurrence_type: Optional[str] = Field(None, pattern="^(daily|weekly|monthly)$")
    estimated_minutes: int = Field(default=30, ge=5, le=480)

    @field_validator("due_time")
    @classmethod
    def validate_due_time(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v == "":
            return None
        parts = v.strip().split(":")
        if len(parts) < 2:
            raise ValueError("due_time must be in HH:MM format")
        hour, minute = int(parts[0]), int(parts[1])
        if not (0 <= hour <= 23 and 0 <= minute <= 59):
            raise ValueError("due_time hours must be 00-23 and minutes 00-59")
        return f"{hour:02d}:{minute:02d}"


class TaskCreate(TaskBase):
    subtasks: List[str] = Field(default_factory=list)
    reminder_time: Optional[datetime] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = Field(None, max_length=4000)
    category: Optional[str] = Field(None, min_length=1, max_length=60)
    priority: Optional[str] = Field(None, pattern="^(low|medium|high)$")
    status: Optional[str] = Field(None, pattern="^(pending|in_progress|completed|overdue)$")
    due_date: Optional[date] = None
    due_time: Optional[str] = Field(None, max_length=10)
    is_recurring: Optional[bool] = None
    recurrence_type: Optional[str] = Field(None, pattern="^(daily|weekly|monthly)$")
    estimated_minutes: Optional[int] = Field(None, ge=5, le=480)
    reminder_time: Optional[datetime] = None

    @field_validator("due_time")
    @classmethod
    def validate_due_time(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v == "":
            return None
        parts = v.strip().split(":")
        if len(parts) < 2:
            raise ValueError("due_time must be in HH:MM format")
        hour, minute = int(parts[0]), int(parts[1])
        if not (0 <= hour <= 23 and 0 <= minute <= 59):
            raise ValueError("due_time hours must be 00-23 and minutes 00-59")
        return f"{hour:02d}:{minute:02d}"


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    title: str
    description: Optional[str] = None
    category: str
    priority: str
    status: str
    due_date: Optional[date] = None
    due_time: Optional[str] = None
    is_recurring: bool
    recurrence_type: Optional[str] = None
    estimated_minutes: int = 30
    reschedule_count: int = 0
    goal_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None
    subtasks: List[SubtaskOut] = []
    reminders: List[ReminderInline] = []


class ActivityLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    task_id: Optional[int] = None
    action: str
    message: str
    created_at: datetime
