# TaskFlow — Premium Daily Task & Reminder App

TaskFlow is a full-stack personal productivity web application built with **React 19 + TypeScript + Tailwind CSS + Recharts** and **FastAPI + SQLAlchemy + APScheduler + Alembic**.

It helps you plan daily tasks, automatically tracks overdue deadlines, delivers real browser notifications through a Service Worker and backend reminder scheduler, and visualizes productivity using live database-backed charts.

---

## Project Structure

```text
TASKFLOW/
├── backend/
│   ├── alembic/                  # Database migrations (SQLite & PostgreSQL ready)
│   ├── alembic.ini
│   ├── .env.example
│   ├── requirements.txt
│   └── app/
│       ├── main.py               # FastAPI app, CORS, APScheduler lifespan
│       ├── config.py             # Environment settings
│       ├── database.py           # SQLAlchemy engine & session setup
│       ├── models/               # User, NotificationSettings, NotificationLog, Task, Subtask, Reminder, ActivityLog
│       ├── schemas/              # Pydantic validation schemas
│       ├── api/                  # auth, tasks, reminders, analytics routers
│       ├── services/             # auth, task (recurring/overdue), reminder scheduler
│       └── utils/                # datetime helpers
├── frontend/
│   ├── public/
│   │   ├── sw.js                 # Service Worker for browser notifications & actions
│   │   └── icon.svg
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── components/           # ui, layout, tasks, reminders, common
│       ├── context/              # AuthContext, ThemeContext, TaskContext, ToastContext
│       ├── hooks/                # useKeyboardShortcuts, useDebounce
│       ├── lib/                  # utils (cn, date/time/priority helpers)
│       ├── pages/                # Dashboard, My Tasks, Today, Upcoming, Completed, Overdue, Calendar, Analytics, Settings, Login, Register
│       ├── services/             # API client & browser notification service
│       ├── types/                # Shared TypeScript interfaces
│       ├── App.tsx
│       ├── main.tsx
│       └── index.css
└── README.md
```

---

## Installation Commands

### 1. Backend Setup
```bash
cd backend
python -m venv .venv
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
# macOS / Linux
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

### 2. Frontend Setup
```bash
cd frontend
npm install
```

---

## Database Setup & Migrations

TaskFlow uses **SQLite** by default (`sqlite:///./taskflow.db`) and is ready for **PostgreSQL** by updating `DATABASE_URL` in `backend/.env`.

Run migrations:
```bash
cd backend
alembic upgrade head
```

---

## Startup Commands

### Backend (FastAPI + Reminder Scheduler)
```bash
cd backend
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```
API docs: http://127.0.0.1:8000/docs

### Frontend (Vite Dev Server)
```bash
cd frontend
npm run dev
```
Open: http://localhost:5174 (or whichever port Vite prints in the terminal, e.g., `http://localhost:5174`, if port `5173` is already used by another project on your machine).

The Vite dev server automatically proxies `/api` requests to `http://127.0.0.1:8000`.

---

## Browser Notification Setup

1. Sign in to TaskFlow and open **Settings**.
2. Click **Enable Notifications** to grant browser permission.
3. TaskFlow registers `/sw.js` (Service Worker) and uses the **Browser Notifications API** alongside the backend **APScheduler** job (runs every 30 seconds).
4. Click **Test** in Settings to verify live notification delivery.
5. Configure:
   - Morning pending-task summary time
   - Daily unfinished check-in time
   - Evening completion summary time
   - Overdue task alerts (once per day per task)
   - Default snooze duration

> **Note:** Browser notifications require HTTPS or `localhost`. If the browser tab is offline, pending notifications remain queued in the database and are delivered automatically once connectivity returns.

---

## Keyboard Shortcuts

- `N` — Quick-add a new task
- `Ctrl + K` / `Cmd + K` — Jump to task search
- `Esc` — Close open drawers/menus

---

## Mobile App (PWA & Android APK)

TaskFlow AI is configured as an **installable Progressive Web App (PWA)** with:
- Web App Manifest ([manifest.webmanifest](frontend/public/manifest.webmanifest)) + PNG app icons (`192x192`, `512x512`, `apple-touch-icon.png`)
- Offline app-shell caching in Service Worker (`frontend/public/sw.js`)
- Native **mobile bottom tab bar** (`Home`, `Today`, `+ Quick Add`, `Focus`, `More`) with safe-area support
- In-app **Install App** button (`Settings → Mobile App`)

**Install on Phone:**
- **Android (Chrome):** Menu (⋮) → **Install app** / **Add to Home screen**
- **iPhone (Safari):** Share → **Add to Home Screen**

**Optional Native Android APK (via Capacitor):**
```bash
cd frontend
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "TaskFlow AI" "com.taskflow.ai" --web-dir dist
npm run build
npx cap add android
npx cap sync
npx cap open android
```

---

## Implemented Features

- **Authentication**: Register, Login, JWT session persistence, Profile editing.
- **Dashboard**: Time-aware greeting, live KPIs (Total, Completed, Pending, Overdue), daily productivity progress bar, today's tasks, upcoming deadlines, recent activity.
- **Task CRUD**: Create, edit, delete (with confirmation dialog), complete/undo, priority (`High`/`Medium`/`Low`), status (`Pending`/`In Progress`/`Completed`/`Overdue`), categories, due date & time, recurring tasks (`Daily`/`Weekly`/`Monthly` with automatic next-occurrence creation), subtasks, search & multi-filter, CSV export.
- **Views**: Dashboard, My Tasks, Today, Upcoming, Completed, Overdue, Calendar (month & week views), Analytics (Recharts), Settings.
- **Analytics**: Daily completion bar chart (14 days), Weekly productivity line chart (6 weeks), Monthly productivity bar chart (6 months), Completed vs. Pending pie chart, Most productive days of week, Priority breakdown, live streak tracking.
- **Notifications**: Service Worker (`/sw.js`), Browser Notifications API, APScheduler background checks, auto-overdue status updates, snooze (10m/15m/30m), dismiss, morning/daily/evening summaries, notification history log.
- **UI/UX**: Dark & Light & System themes, responsive sidebar & mobile drawer, subtle animations, empty/loading/error states, toast notifications.
