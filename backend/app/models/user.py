from datetime import datetime, date
from typing import Optional
from sqlalchemy import String, Boolean, DateTime, Date, ForeignKey, Text, Integer, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.utils.datetime_utils import local_now


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    theme: Mapped[str] = mapped_column(String(20), default="dark", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=local_now, nullable=False)

    tasks = relationship("Task", back_populates="user", cascade="all, delete-orphan")
    notification_settings = relationship(
        "NotificationSettings",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    notification_logs = relationship(
        "NotificationLog",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    activity_logs = relationship(
        "ActivityLog",
        back_populates="user",
        cascade="all, delete-orphan",
    )


class NotificationSettings(Base):
    __tablename__ = "notification_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    browser_notifications_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    daily_reminder_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    daily_reminder_time: Mapped[str] = mapped_column(String(10), default="09:00", nullable=False)
    morning_summary_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    morning_summary_time: Mapped[str] = mapped_column(String(10), default="08:30", nullable=False)
    evening_summary_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    evening_summary_time: Mapped[str] = mapped_column(String(10), default="20:00", nullable=False)
    overdue_alerts_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    default_snooze_minutes: Mapped[int] = mapped_column(Integer, default=15, nullable=False)
    default_lead_minutes: Mapped[int] = mapped_column(Integer, default=15, nullable=False)
    sound_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    last_morning_summary_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    last_evening_summary_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    last_daily_reminder_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    user = relationship("User", back_populates="notification_settings")


class NotificationLog(Base):
    __tablename__ = "notification_logs"
    __table_args__ = (
        UniqueConstraint("user_id", "dedupe_key", name="uq_notification_user_dedupe"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    task_id: Mapped[Optional[int]] = mapped_column(ForeignKey("tasks.id", ondelete="CASCADE"), nullable=True)
    reminder_id: Mapped[Optional[int]] = mapped_column(ForeignKey("reminders.id", ondelete="SET NULL"), nullable=True)
    type: Mapped[str] = mapped_column(String(40), nullable=False)  # task_reminder, overdue, morning_summary, evening_summary, daily_reminder, test
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    dedupe_key: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    is_delivered: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    snoozed_until: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=local_now, nullable=False)

    user = relationship("User", back_populates="notification_logs")
