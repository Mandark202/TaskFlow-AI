from datetime import datetime, date, time, timedelta, timezone
from typing import Optional


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def local_now() -> datetime:
    return datetime.now()


def parse_time_str(value: Optional[str]) -> Optional[time]:
    if not value:
        return None
    parts = value.strip().split(":")
    if len(parts) < 2:
        return None
    return time(hour=int(parts[0]), minute=int(parts[1]), second=int(parts[2]) if len(parts) > 2 else 0)


def is_task_overdue(due_date: Optional[date], due_time: Optional[str], status: str) -> bool:
    if status == "completed" or due_date is None:
        return False
    now = local_now()
    if due_date < now.date():
        return True
    if due_date == now.date() and due_time:
        parsed = parse_time_str(due_time)
        if parsed is not None:
            due_dt = datetime.combine(due_date, parsed)
            return due_dt < now
    return False


def next_recurrence_date(current_date: date, recurrence_type: str) -> date:
    if recurrence_type == "daily":
        return current_date + timedelta(days=1)
    if recurrence_type == "weekly":
        return current_date + timedelta(weeks=1)
    if recurrence_type == "monthly":
        month = current_date.month + 1
        year = current_date.year
        if month > 12:
            month = 1
            year += 1
        # clamp day to valid end of month
        if month == 12:
            next_month = date(year + 1, 1, 1)
        else:
            next_month = date(year, month + 1, 1)
        last_day = (next_month - timedelta(days=1)).day
        return date(year, month, min(current_date.day, last_day))
    return current_date + timedelta(days=1)
