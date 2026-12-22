import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TaskProvider } from './context/TaskContext';
import { AppLayout } from './components/layout/AppLayout';
import { LoadingState } from './components/common/Common';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { TaskListPage } from './pages/TaskListPage';
import { CalendarPage } from './pages/CalendarPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { FocusModePage } from './pages/FocusModePage';
import { PlannerPage } from './pages/PlannerPage';
import { AICoachPage } from './pages/AICoachPage';
import { GardenPage } from './pages/GardenPage';
import { ReflectionPage } from './pages/ReflectionPage';

function ProtectedRoutes() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)]">
        <LoadingState label="Starting TaskFlow..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  return (
    <TaskProvider>
      <AppLayout>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route
            path="/tasks"
            element={
              <TaskListPage
                view="all"
                title="My Tasks"
                subtitle="View, search, filter, and manage all your tasks."
                emptyTitle="No tasks found"
                emptyDescription="Create your first task or clear your active filters to see results."
              />
            }
          />
          <Route
            path="/today"
            element={
              <TaskListPage
                view="today"
                title="Today"
                subtitle="Focus on what needs to get done today."
                emptyTitle="Nothing due today"
                emptyDescription="Enjoy your clear day or add a task scheduled for today."
                defaultDateOnCreate="today"
              />
            }
          />
          <Route
            path="/upcoming"
            element={
              <TaskListPage
                view="upcoming"
                title="Upcoming"
                subtitle="Plan ahead with your future deadlines."
                emptyTitle="No upcoming tasks"
                emptyDescription="Tasks scheduled for future dates will appear here."
              />
            }
          />
          <Route
            path="/completed"
            element={
              <TaskListPage
                view="completed"
                title="Completed"
                subtitle="Review your finished tasks and accomplishments."
                emptyTitle="No completed tasks yet"
                emptyDescription="Check off tasks as you finish them to build momentum."
              />
            }
          />
          <Route
            path="/overdue"
            element={
              <TaskListPage
                view="overdue"
                title="Overdue"
                subtitle="Catch up on tasks past their deadline."
                emptyTitle="Zero overdue tasks"
                emptyDescription="Awesome job staying on top of your deadlines!"
              />
            }
          />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/focus" element={<FocusModePage />} />
          <Route path="/planner" element={<PlannerPage />} />
          <Route path="/coach" element={<AICoachPage />} />
          <Route path="/garden" element={<GardenPage />} />
          <Route path="/reflection" element={<ReflectionPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppLayout>
    </TaskProvider>
  );
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)]">
        <LoadingState label="Loading..." />
      </div>
    );
  }
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route
                path="/login"
                element={
                  <PublicOnlyRoute>
                    <LoginPage />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/register"
                element={
                  <PublicOnlyRoute>
                    <RegisterPage />
                  </PublicOnlyRoute>
                }
              />
              <Route path="/*" element={<ProtectedRoutes />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
