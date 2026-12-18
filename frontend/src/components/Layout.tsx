import { useEffect, useState, type ReactNode } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Clock,
  LayoutDashboard,
  Menu,
  Plus,
  X,
} from 'lucide-react';
import type { NavView } from '../types';

interface LayoutProps {
  activeView: NavView;
  onNavigate: (view: NavView) => void;
  onNewTask: () => void;
  urgentNotifications: number;
  completionSummary: {
    completed: number;
    total: number;
    percentage: number;
  };
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'subjects', label: 'Subjects', icon: BookOpen },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'planner', label: 'Study Planner', icon: Clock },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

const VIEW_LABELS: Record<NavView, string> = {
  dashboard: 'Dashboard',
  tasks: 'Tasks',
  subjects: 'Subjects',
  calendar: 'Calendar',
  planner: 'Study Planner',
  progress: 'Progress',
  notifications: 'Notifications',
};

function BrandMark() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="2" y="2" width="24" height="24" rx="7" fill="#5B46D9" />
      <rect x="6.5" y="7.5" width="7" height="13" rx="2" fill="#E6F1FC" />
      <path
        d="M16.2 14.4L18.4 16.6L22.2 12"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Layout({
  activeView,
  onNavigate,
  onNewTask,
  urgentNotifications,
  completionSummary,
  children,
}: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [activeView]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  const progressRatio = Math.max(0, Math.min(1, completionSummary.percentage / 100));

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#F1F6FC] text-[#0F172A]">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#DCE6F4] px-5">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="flex min-w-0 items-center gap-2.5 text-left"
        >
          <BrandMark />
          <span className="font-display text-[15px] font-semibold tracking-tight text-[#0F172A] whitespace-nowrap">
            Student Task Manager
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#475569] hover:bg-[#E6F1FC] hover:text-[#0F172A] lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            const showCount = item.id === 'notifications' && urgentNotifications > 0;

            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[42px] w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#E1EEFC] text-[#3E2CA6]'
                      : 'text-[#334155] hover:bg-[#E6F1FC]/75 hover:text-[#0F172A]'
                  }`}
                >
                  <span className="flex items-center gap-3 whitespace-nowrap">
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 ${
                        active ? 'text-[#5B46D9]' : 'text-[#526277]'
                      }`}
                      strokeWidth={active ? 2 : 1.75}
                      aria-hidden="true"
                    />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </span>
                  {showCount ? (
                    <span className="text-xs font-semibold text-[#B91C1C] tabular-nums">
                      {urgentNotifications}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="shrink-0 border-t border-[#DCE6F4] p-4">
        <button
          type="button"
          onClick={() => onNavigate('progress')}
          className="w-full rounded-lg px-2 py-2 text-left transition-colors hover:bg-[#E6F1FC]"
        >
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-medium text-[#334155]">Overall progress</span>
            <span className="font-semibold text-[#3E2CA6] tabular-nums">
              {completionSummary.percentage}%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE6F4]">
            <div
              className="h-full w-full origin-left bg-[#5B46D9] transition-transform duration-300"
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-[#475569] tabular-nums">
            {completionSummary.completed} of {completionSummary.total} tasks completed
          </p>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-[#F8FAFD] text-[#0F172A]">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#DCE6F4] lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#0F172A]/35"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] border-r border-[#DCE6F4]">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#334155] hover:bg-[#F1F6FC] hover:text-[#0F172A] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm whitespace-nowrap">
              <span className="hidden text-[#64748B] sm:inline">Workspace</span>
              <span className="hidden text-[#CBD5E1] sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-display font-semibold text-[#0F172A]">
                {VIEW_LABELS[activeView]}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              aria-label={
                urgentNotifications > 0
                  ? `Notifications, ${urgentNotifications} urgent reminders`
                  : 'Notifications'
              }
              className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                activeView === 'notifications'
                  ? 'border-[#C7DCF6] bg-[#E6F1FC] text-[#3E2CA6]'
                  : 'border-transparent text-[#475569] hover:bg-[#F1F6FC] hover:text-[#0F172A]'
              }`}
            >
              <Bell className="h-[18px] w-[18px]" strokeWidth={1.85} />
              {urgentNotifications > 0 ? (
                <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-semibold leading-none text-white tabular-nums">
                  {urgentNotifications > 9 ? '9+' : urgentNotifications}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={onNewTask}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-[#5B46D9] px-4 py-2 text-sm font-medium text-white whitespace-nowrap hover:bg-[#4C38C2]"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              <span>New task</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
