export type TaskPriority = 'Low' | 'Medium' | 'High';
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';
export type TaskCategory =
  | 'Assignment'
  | 'Exam'
  | 'Project'
  | 'Lab'
  | 'Reading'
  | 'Quiz'
  | 'Other';

export const TASK_PRIORITIES: TaskPriority[] = ['High', 'Medium', 'Low'];
export const TASK_STATUSES: TaskStatus[] = ['Pending', 'In Progress', 'Completed'];
export const TASK_CATEGORIES: TaskCategory[] = [
  'Assignment',
  'Exam',
  'Project',
  'Lab',
  'Reading',
  'Quiz',
  'Other',
];

export const SUBJECT_COLOR_SWATCHES = [
  { label: 'Indigo', value: '#5B46D9' },
  { label: 'Cerulean', value: '#2589D8' },
  { label: 'Violet', value: '#7C3AED' },
  { label: 'Sky', value: '#0284C7' },
  { label: 'Teal', value: '#0D9488' },
  { label: 'Cobalt', value: '#3B5CCC' },
  { label: 'Slate Blue', value: '#475569' },
  { label: 'Plum', value: '#6D28D9' },
];

export type NavView =
  | 'dashboard'
  | 'tasks'
  | 'subjects'
  | 'calendar'
  | 'planner'
  | 'progress'
  | 'notifications';

export interface Subject {
  _id: string;
  name: string;
  code: string;
  instructor: string;
  color: string;
  targetHoursPerWeek: number;
  description: string;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  completionRate: number;
  completedStudyMinutes: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubjectInput {
  name: string;
  code: string;
  instructor: string;
  color: string;
  targetHoursPerWeek: number;
  description: string;
}

export interface Task {
  _id: string;
  title: string;
  description: string;
  subject: string | null;
  subjectName: string;
  subjectColor: string;
  category: TaskCategory;
  dueDate: string; // YYYY-MM-DD
  priority: TaskPriority;
  status: TaskStatus;
  estimatedMinutes: number;
  isOverdue: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskInput {
  title: string;
  description: string;
  subjectId?: string | null;
  subjectName?: string;
  category: TaskCategory;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  estimatedMinutes: number;
}

export interface TaskFilterParams {
  search?: string;
  subject?: string;
  priority?: string;
  status?: string;
  category?: string;
  sortBy?: 'dueDate' | 'priority' | 'title' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
  from?: string;
  to?: string;
}

export interface StudySession {
  _id: string;
  title: string;
  subject: string | null;
  subjectName: string;
  subjectColor: string;
  task: string | null;
  taskTitle?: string | null;
  scheduledDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  durationMinutes: number;
  notes: string;
  completed: boolean;
  completedAt?: string | null;
  createdAt?: string;
}

export interface StudySessionInput {
  title: string;
  subjectId?: string | null;
  subjectName?: string;
  taskId?: string | null;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  notes: string;
  completed?: boolean;
}

export interface DashboardStats {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  pendingOnlyTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  dueTodayCount: number;
  completionPercentage: number;
  totalSubjects: number;
  totalStudyMinutesLogged: number;
  totalStudySessionsCompleted: number;
}

export interface WeeklyProductivityPoint {
  date: string;
  day: string;
  shortDate: string;
  tasksCompleted: number;
  tasksDue: number;
  studyMinutes: number;
  studyHours: number;
  sessionsCompleted: number;
}

export interface SubjectBreakdownItem {
  _id: string;
  name: string;
  code: string;
  color: string;
  targetHoursPerWeek: number;
  total: number;
  completed: number;
  remaining: number;
  overdue: number;
  completionRate: number;
  studyHours: number;
}

export interface PriorityBreakdownItem {
  priority: TaskPriority;
  total: number;
  completed: number;
  remaining: number;
}

export interface StatusBreakdownItem {
  name: string;
  value: number;
  color: string;
}

export interface CategoryBreakdownItem {
  category: string;
  total: number;
  completed: number;
}

export interface DashboardData {
  today: string;
  stats: DashboardStats;
  todayTasks: Task[];
  upcomingDeadlines: Task[];
  todaySessions: StudySession[];
  weeklyProductivity: WeeklyProductivityPoint[];
  subjectBreakdown: SubjectBreakdownItem[];
  priorityBreakdown: PriorityBreakdownItem[];
  statusBreakdown: StatusBreakdownItem[];
  categoryBreakdown: CategoryBreakdownItem[];
}

export interface NotificationItem {
  id: string;
  taskId: string;
  type: 'overdue' | 'due_today' | 'approaching' | 'completed';
  title: string;
  message: string;
  subjectName: string;
  subjectColor: string;
  priority: string;
  category: string;
  dueDate: string;
  daysDelta: number;
  timestamp: string;
}

export interface NotificationsData {
  today: string;
  counts: {
    overdue: number;
    approaching: number;
    completed: number;
    urgent: number;
  };
  overdue: NotificationItem[];
  approaching: NotificationItem[];
  completed: NotificationItem[];
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
}
