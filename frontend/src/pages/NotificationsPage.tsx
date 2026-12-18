import { useCallback, useEffect, useState } from 'react';
import { Check, CheckCircle2, Clock, AlertTriangle, X } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/Skeletons';
import { extractApiError, notificationsApi } from '../services/api';
import type { NotificationItem, NotificationsData } from '../types';
import { formatMediumDate, getTodayIso } from '../utils/date';

interface NotificationsPageProps {
  refreshKey: number;
  dismissedIds: Set<string>;
  onDismiss: (id: string) => void;
  onRestoreDismissed: () => void;
  onCompleteTaskById: (taskId: string) => Promise<void>;
  onOpenTasks: () => void;
}

type FilterTab = 'all' | 'overdue' | 'approaching' | 'completed';

export function NotificationsPage({
  refreshKey,
  dismissedIds,
  onDismiss,
  onRestoreDismissed,
  onCompleteTaskById,
  onOpenTasks,
}: NotificationsPageProps) {
  const [data, setData] = useState<NotificationsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<FilterTab>('all');
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const todayIso = getTodayIso();

  const loadNotifications = useCallback(async () => {
    setError(null);
    try {
      const payload = await notificationsApi.list(todayIso);
      setData(payload);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [todayIso]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, refreshKey]);

  const handleComplete = async (taskId: string) => {
    setBusyTaskId(taskId);
    try {
      await onCompleteTaskById(taskId);
    } finally {
      setBusyTaskId(null);
    }
  };

  const overdue = (data?.overdue ?? []).filter((item) => !dismissedIds.has(item.id));
  const approaching = (data?.approaching ?? []).filter((item) => !dismissedIds.has(item.id));
  const completed = (data?.completed ?? []).filter((item) => !dismissedIds.has(item.id));

  const visibleItems: NotificationItem[] =
    tab === 'overdue'
      ? overdue
      : tab === 'approaching'
        ? approaching
        : tab === 'completed'
          ? completed
          : [...overdue, ...approaching, ...completed];

  const totalDismissed = dismissedIds.size;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-[28px]">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-[#475569] tabular-nums">
            {overdue.length} overdue · {approaching.length} approaching · {completed.length}{' '}
            recently completed
          </p>
        </div>

        {totalDismissed > 0 ? (
          <button
            type="button"
            onClick={onRestoreDismissed}
            className="text-xs font-medium text-[#5B46D9] whitespace-nowrap hover:text-[#3E2CA6]"
          >
            Restore {totalDismissed} dismissed
          </button>
        ) : null}
      </div>

      {error ? <ErrorBanner message={error} onRetry={loadNotifications} /> : null}

      <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="border-b border-[#EDF2F8] p-4 sm:px-6">
          <div
            role="tablist"
            aria-label="Filter notifications"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F6FC] p-1"
          >
            {(
              [
                { id: 'all', label: `All (${overdue.length + approaching.length + completed.length})` },
                { id: 'overdue', label: `Overdue (${overdue.length})` },
                { id: 'approaching', label: `Approaching (${approaching.length})` },
                { id: 'completed', label: `Completed (${completed.length})` },
              ] as Array<{ id: FilterTab; label: string }>
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-white text-[#3E2CA6] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading && !data ? (
          <TableSkeleton rows={5} />
        ) : visibleItems.length === 0 ? (
          <EmptyState
            title="You are all caught up"
            description={
              tab === 'overdue'
                ? 'No overdue assignments right now.'
                : tab === 'approaching'
                  ? 'No upcoming deadlines due within the next 7 days.'
                  : tab === 'completed'
                    ? 'Tasks you finish will appear here as confirmations.'
                    : 'No active reminders to display.'
            }
            actionLabel="View all tasks"
            onAction={onOpenTasks}
          />
        ) : (
          <ul className="divide-y divide-[#EDF2F8]">
            {visibleItems.map((item) => {
              const isOverdue = item.type === 'overdue';
              const isToday = item.type === 'due_today';
              const isCompleted = item.type === 'completed';

              const rowBg = isOverdue ? 'bg-[#FEF2F2]/55' : 'bg-white hover:bg-[#F8FAFD]';
              const icon = isOverdue ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
              ) : isCompleted ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
              ) : (
                <Clock
                  className={`h-4 w-4 shrink-0 ${
                    isToday ? 'text-[#5B46D9]' : 'text-[#B45309]'
                  }`}
                  aria-hidden="true"
                />
              );

              const statusColor = isOverdue
                ? 'font-medium text-[#B91C1C]'
                : isToday
                  ? 'font-medium text-[#5B46D9]'
                  : isCompleted
                    ? 'font-medium text-[#15803D]'
                    : 'font-medium text-[#B45309]';

              return (
                <li
                  key={item.id}
                  className={`flex flex-col justify-between gap-3 px-6 py-4 transition-colors sm:flex-row sm:items-center ${rowBg}`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <div className="pt-0.5">{icon}</div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#0F172A]">{item.title}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#475569]">
                        <span className={statusColor}>{item.message}</span>
                        <span aria-hidden="true" className="text-[#CBD5E1]">
                          ·
                        </span>
                        <span>{item.subjectName}</span>
                        <span aria-hidden="true" className="text-[#CBD5E1]">
                          ·
                        </span>
                        <span>{item.category}</span>
                        <span aria-hidden="true" className="text-[#CBD5E1]">
                          ·
                        </span>
                        <span className="tabular-nums">Due {formatMediumDate(item.dueDate)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-end gap-2 pl-7 sm:pl-0">
                    {!isCompleted ? (
                      <button
                        type="button"
                        disabled={busyTaskId === item.taskId}
                        onClick={() => handleComplete(item.taskId)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#DCE6F4] bg-white px-3 py-1.5 text-xs font-medium text-[#3E2CA6] whitespace-nowrap hover:bg-[#EFEBFD] disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Mark complete</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => onDismiss(item.id)}
                      aria-label={`Dismiss reminder for ${item.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-[#64748B] hover:bg-white hover:text-[#0F172A]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
