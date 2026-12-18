import { useCallback, useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { TaskModal } from './components/TaskModal';
import { ToastContainer } from './components/ToastContainer';
import { CalendarPage } from './pages/CalendarPage';
import { DashboardPage } from './pages/DashboardPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProgressPage } from './pages/ProgressPage';
import { StudyPlannerPage } from './pages/StudyPlannerPage';
import { SubjectsPage } from './pages/SubjectsPage';
import { TasksPage } from './pages/TasksPage';
import {
  extractApiError,
  notificationsApi,
  studyApi,
  subjectsApi,
  tasksApi,
} from './services/api';
import type {
  NavView,
  StudySession,
  Subject,
  Task,
  TaskInput,
  TaskStatus,
  ToastMessage,
} from './types';
import { getTodayIso } from './utils/date';

const DISMISSED_STORAGE_KEY = 'stm_dismissed_notifications_v1';

function readDismissedIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(DISMISSED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [refreshKey, setRefreshKey] = useState(0);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [pendingTaskFilter, setPendingTaskFilter] = useState<string>('');

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultSubjectId, setDefaultSubjectId] = useState<string | null>(null);
  const [defaultDueDate, setDefaultDueDate] = useState<string | null>(null);

  const [urgentCount, setUrgentCount] = useState(0);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(readDismissedIds);
  const [completionSummary, setCompletionSummary] = useState({
    completed: 0,
    total: 0,
    percentage: 0,
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((tone: ToastMessage['tone'], title: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, title }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const loadSharedShellData = useCallback(async () => {
    const todayIso = getTodayIso();
    try {
      const [subjectList, notifData, allTasks] = await Promise.all([
        subjectsApi.list(todayIso),
        notificationsApi.list(todayIso),
        tasksApi.list({}, todayIso),
      ]);
      setSubjects(subjectList);

      const activeUrgent = [
        ...notifData.overdue,
        ...notifData.approaching.filter((item) => item.daysDelta <= 2),
      ].filter((item) => !dismissedIds.has(item.id)).length;
      setUrgentCount(activeUrgent);

      const total = allTasks.length;
      const completed = allTasks.filter((t) => t.status === 'Completed').length;
      setCompletionSummary({
        completed,
        total,
        percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
      });
    } catch {
      // Page-level views display actionable retry banners on fetch failure.
    } finally {
      setSubjectsLoading(false);
    }
  }, [dismissedIds]);

  useEffect(() => {
    loadSharedShellData();
  }, [loadSharedShellData, refreshKey]);

  const persistDismissed = (next: Set<string>) => {
    setDismissedIds(next);
    try {
      window.localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(Array.from(next)));
    } catch {
      // Ignore storage quota errors in restricted iframe modes.
    }
  };

  const handleDismissNotification = (id: string) => {
    const next = new Set(dismissedIds);
    next.add(id);
    persistDismissed(next);
  };

  const handleRestoreDismissed = () => {
    persistDismissed(new Set());
  };

  const openNewTaskModal = (opts?: { subjectId?: string | null; dueDate?: string | null }) => {
    setEditingTask(null);
    setDefaultSubjectId(opts?.subjectId ?? null);
    setDefaultDueDate(opts?.dueDate ?? null);
    setTaskModalOpen(true);
  };

  const openEditTaskModal = (task: Task) => {
    setEditingTask(task);
    setDefaultSubjectId(null);
    setDefaultDueDate(null);
    setTaskModalOpen(true);
  };

  const handleSaveTask = async (payload: TaskInput, editingId?: string) => {
    if (editingId) {
      const res = await tasksApi.update(editingId, payload);
      pushToast('success', res.message);
    } else {
      const res = await tasksApi.create(payload);
      pushToast('success', res.message);
    }
    triggerRefresh();
  };

  const handleToggleTask = async (task: Task) => {
    const nextStatus: TaskStatus = task.status === 'Completed' ? 'Pending' : 'Completed';
    try {
      const res = await tasksApi.update(task._id, { status: nextStatus });
      pushToast(
        nextStatus === 'Completed' ? 'success' : 'info',
        nextStatus === 'Completed'
          ? res.message
          : `Reopened "${task.title}".`
      );
      triggerRefresh();
    } catch (err) {
      pushToast('error', extractApiError(err).message);
    }
  };

  const handleChangeTaskStatus = async (task: Task, status: TaskStatus) => {
    try {
      const res = await tasksApi.update(task._id, { status });
      pushToast('success', res.message);
      triggerRefresh();
    } catch (err) {
      pushToast('error', extractApiError(err).message);
    }
  };

  const handleCompleteTaskById = async (taskId: string) => {
    try {
      const res = await tasksApi.update(taskId, { status: 'Completed' });
      pushToast('success', res.message);
      triggerRefresh();
    } catch (err) {
      pushToast('error', extractApiError(err).message);
    }
  };

  const handleDeleteTask = async (task: Task) => {
    try {
      const msg = await tasksApi.remove(task._id);
      pushToast('success', msg);
      triggerRefresh();
    } catch (err) {
      pushToast('error', extractApiError(err).message);
    }
  };

  const handleToggleSession = async (session: StudySession) => {
    const nextCompleted = !session.completed;
    try {
      const res = await studyApi.update(session._id, { completed: nextCompleted });
      pushToast(nextCompleted ? 'success' : 'info', res.message);
      triggerRefresh();
    } catch (err) {
      pushToast('error', extractApiError(err).message);
    }
  };

  const handleNavigateTasksWithStatus = (status: string) => {
    setPendingTaskFilter(status);
    setActiveView('tasks');
  };

  const handleOpenSubject = (subjectId: string) => {
    setSelectedSubjectId(subjectId);
    setActiveView('subjects');
  };

  const consumeInitialFilter = useCallback(() => {
    setPendingTaskFilter('');
  }, []);

  return (
    <>
      <Layout
        activeView={activeView}
        onNavigate={setActiveView}
        onNewTask={() => openNewTaskModal()}
        urgentNotifications={urgentCount}
        completionSummary={completionSummary}
      >
        {activeView === 'dashboard' ? (
          <DashboardPage
            refreshKey={refreshKey}
            onNavigate={setActiveView}
            onNavigateTasksWithStatus={handleNavigateTasksWithStatus}
            onOpenSubject={handleOpenSubject}
            onNewTask={(dueDate) => openNewTaskModal({ dueDate })}
            onEditTask={openEditTaskModal}
            onToggleTask={handleToggleTask}
            onToggleSession={handleToggleSession}
          />
        ) : null}

        {activeView === 'tasks' ? (
          <TasksPage
            subjects={subjects}
            refreshKey={refreshKey}
            initialStatusFilter={pendingTaskFilter}
            onConsumeInitialFilter={consumeInitialFilter}
            onNewTask={() => openNewTaskModal()}
            onEditTask={openEditTaskModal}
            onToggleTask={handleToggleTask}
            onChangeStatus={handleChangeTaskStatus}
            onDeleteTask={handleDeleteTask}
          />
        ) : null}

        {activeView === 'subjects' ? (
          <SubjectsPage
            subjects={subjects}
            subjectsLoading={subjectsLoading}
            refreshKey={refreshKey}
            selectedSubjectId={selectedSubjectId}
            onSelectSubject={setSelectedSubjectId}
            onDataChanged={triggerRefresh}
            onNotify={pushToast}
            onNewTaskForSubject={(subjectId) => openNewTaskModal({ subjectId })}
            onEditTask={openEditTaskModal}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
          />
        ) : null}

        {activeView === 'calendar' ? (
          <CalendarPage
            refreshKey={refreshKey}
            onNewTaskForDate={(dueDate) => openNewTaskModal({ dueDate })}
            onEditTask={openEditTaskModal}
            onToggleTask={handleToggleTask}
          />
        ) : null}

        {activeView === 'planner' ? (
          <StudyPlannerPage
            subjects={subjects}
            refreshKey={refreshKey}
            onDataChanged={triggerRefresh}
            onNotify={pushToast}
            onToggleSession={handleToggleSession}
          />
        ) : null}

        {activeView === 'progress' ? (
          <ProgressPage refreshKey={refreshKey} onNavigate={setActiveView} />
        ) : null}

        {activeView === 'notifications' ? (
          <NotificationsPage
            refreshKey={refreshKey}
            dismissedIds={dismissedIds}
            onDismiss={handleDismissNotification}
            onRestoreDismissed={handleRestoreDismissed}
            onCompleteTaskById={handleCompleteTaskById}
            onOpenTasks={() => setActiveView('tasks')}
          />
        ) : null}
      </Layout>

      <TaskModal
        open={taskModalOpen}
        subjects={subjects}
        editingTask={editingTask}
        defaultSubjectId={defaultSubjectId}
        defaultDueDate={defaultDueDate}
        onClose={() => setTaskModalOpen(false)}
        onSubmit={handleSaveTask}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
