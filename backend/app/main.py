import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.background import BackgroundScheduler

from app.config import get_settings
from app.database import Base, engine
from app import models  # noqa: F401 - ensure all models are registered
from app.api import auth, tasks, reminders, analytics, productivity, ai
from app.services.reminder_service import scheduled_reminder_job

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
settings = get_settings()

scheduler = BackgroundScheduler()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure database schema exists (Alembic migrations are also included in /backend/alembic)
    Base.metadata.create_all(bind=engine)
    # Run an initial pass on startup and schedule periodic checks
    scheduled_reminder_job()
    scheduler.add_job(
        scheduled_reminder_job,
        trigger="interval",
        seconds=settings.REMINDER_CHECK_INTERVAL_SECONDS,
        id="taskflow_reminder_job",
        replace_existing=True,
    )
    scheduler.start()
    logger.info("TaskFlow reminder scheduler started (interval=%ss)", settings.REMINDER_CHECK_INTERVAL_SECONDS)
    try:
        yield
    finally:
        if scheduler.running:
            scheduler.shutdown(wait=False)
        logger.info("TaskFlow reminder scheduler stopped")


app = FastAPI(
    title="TaskFlow API",
    description="Premium personal task management and daily reminder backend API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(tasks.router)
app.include_router(reminders.router)
app.include_router(analytics.router)
app.include_router(productivity.router)
app.include_router(ai.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "scheduler_running": scheduler.running,
    }
