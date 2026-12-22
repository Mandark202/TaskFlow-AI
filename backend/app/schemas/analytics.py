from typing import List
from pydantic import BaseModel
from app.schemas.task import TaskOut, ActivityLogOut


class DashboardStats(BaseModel):
    total_tasks: int
    completed_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    overdue_tasks: int
    today_total: int
    today_completed: int
    productivity_percentage: float
    today_tasks: List[TaskOut]
    upcoming_tasks: List[TaskOut]
    recent_activity: List[ActivityLogOut]


class DailyPoint(BaseModel):
    date: str
    label: str
    completed: int
    pending: int
    created: int


class PeriodPoint(BaseModel):
    label: str
    completed: int
    total: int
    completion_rate: float


class BreakdownPoint(BaseModel):
    name: str
    value: int


class DayOfWeekPoint(BaseModel):
    day: str
    completed: int


class AnalyticsResponse(BaseModel):
    total_tasks: int
    completed_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    overdue_tasks: int
    completion_rate: float
    current_streak_days: int
    most_productive_day: str
    daily_completion: List[DailyPoint]
    weekly_productivity: List[PeriodPoint]
    monthly_productivity: List[PeriodPoint]
    status_breakdown: List[BreakdownPoint]
    priority_breakdown: List[BreakdownPoint]
    category_breakdown: List[BreakdownPoint]
    productive_days: List[DayOfWeekPoint]
