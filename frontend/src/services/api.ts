import axios, { AxiosError } from 'axios';
import type {
  DashboardData,
  NotificationsData,
  StudySession,
  StudySessionInput,
  Subject,
  SubjectInput,
  Task,
  TaskFilterParams,
  TaskInput,
} from '../types';
import { getTodayIso } from '../utils/date';

const baseURL = import.meta.env.VITE_API_URL || '/api';

export const apiClient = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

export interface ApiErrorPayload {
  message: string;
  fieldErrors?: Record<string, string>;
  status?: number;
}

interface ServerErrorBody {
  message?: string;
  errors?: Record<string, string>;
}

export function extractApiError(error: unknown): ApiErrorPayload {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<ServerErrorBody>;
    const body = axiosErr.response?.data;
    if (body?.message) {
      return {
        message: body.message,
        fieldErrors: body.errors,
        status: axiosErr.response?.status,
      };
    }
    if (axiosErr.code === 'ECONNABORTED') {
      return { message: 'The request timed out. Please try again.' };
    }
    if (!axiosErr.response) {
      return { message: 'Unable to reach the server. Please verify the backend is running.' };
    }
    return {
      message: `Request failed with status ${axiosErr.response.status}.`,
      status: axiosErr.response.status,
    };
  }
  if (error instanceof Error) {
    return { message: error.message };
  }
  return { message: 'An unexpected error occurred.' };
}

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
}

export const dashboardApi = {
  async getSummary(today = getTodayIso()): Promise<DashboardData> {
    const { data } = await apiClient.get<ApiEnvelope<DashboardData>>('/dashboard', {
      params: { today },
    });
    return data.data;
  },
};

export const notificationsApi = {
  async list(today = getTodayIso()): Promise<NotificationsData> {
    const { data } = await apiClient.get<ApiEnvelope<NotificationsData>>('/notifications', {
      params: { today },
    });
    return data.data;
  },
};

export const tasksApi = {
  async list(filters: TaskFilterParams = {}, today = getTodayIso()): Promise<Task[]> {
    const params: Record<string, string> = { today };
    if (filters.search?.trim()) params.search = filters.search.trim();
    if (filters.subject && filters.subject !== 'all') params.subject = filters.subject;
    if (filters.priority && filters.priority !== 'all') params.priority = filters.priority;
    if (filters.status && filters.status !== 'all') params.status = filters.status;
    if (filters.category && filters.category !== 'all') params.category = filters.category;
    if (filters.sortBy) params.sortBy = filters.sortBy;
    if (filters.sortOrder) params.sortOrder = filters.sortOrder;
    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;

    const { data } = await apiClient.get<ApiEnvelope<Task[]>>('/tasks', { params });
    return data.data;
  },

  async create(payload: TaskInput, today = getTodayIso()): Promise<{ data: Task; message: string }> {
    const { data } = await apiClient.post<ApiEnvelope<Task>>('/tasks', payload, {
      params: { today },
    });
    return { data: data.data, message: data.message || 'Task added.' };
  },

  async update(
    id: string,
    payload: Partial<TaskInput>,
    today = getTodayIso()
  ): Promise<{ data: Task; message: string }> {
    const { data } = await apiClient.patch<ApiEnvelope<Task>>(`/tasks/${id}`, payload, {
      params: { today },
    });
    return { data: data.data, message: data.message || 'Task updated.' };
  },

  async remove(id: string): Promise<string> {
    const { data } = await apiClient.delete<{ success: boolean; message?: string }>(`/tasks/${id}`);
    return data.message || 'Task deleted.';
  },
};

export const subjectsApi = {
  async list(today = getTodayIso()): Promise<Subject[]> {
    const { data } = await apiClient.get<ApiEnvelope<Subject[]>>('/subjects', {
      params: { today },
    });
    return data.data;
  },

  async create(payload: SubjectInput): Promise<{ data: Subject; message: string }> {
    const { data } = await apiClient.post<ApiEnvelope<Subject>>('/subjects', payload);
    return { data: data.data, message: data.message || 'Subject created.' };
  },

  async update(id: string, payload: Partial<SubjectInput>): Promise<{ data: Subject; message: string }> {
    const { data } = await apiClient.patch<ApiEnvelope<Subject>>(`/subjects/${id}`, payload);
    return { data: data.data, message: data.message || 'Subject updated.' };
  },

  async remove(id: string, deleteTasks = false): Promise<string> {
    const { data } = await apiClient.delete<{ success: boolean; message?: string }>(
      `/subjects/${id}`,
      { params: { deleteTasks: deleteTasks ? 'true' : 'false' } }
    );
    return data.message || 'Subject deleted.';
  },
};

export const studyApi = {
  async list(params: { date?: string; from?: string; to?: string } = {}): Promise<StudySession[]> {
    const { data } = await apiClient.get<ApiEnvelope<StudySession[]>>('/study-sessions', {
      params,
    });
    return data.data;
  },

  async create(payload: StudySessionInput): Promise<{ data: StudySession; message: string }> {
    const { data } = await apiClient.post<ApiEnvelope<StudySession>>('/study-sessions', payload);
    return { data: data.data, message: data.message || 'Study session scheduled.' };
  },

  async update(
    id: string,
    payload: Partial<StudySessionInput>
  ): Promise<{ data: StudySession; message: string }> {
    const { data } = await apiClient.patch<ApiEnvelope<StudySession>>(
      `/study-sessions/${id}`,
      payload
    );
    return { data: data.data, message: data.message || 'Study session updated.' };
  },

  async remove(id: string): Promise<string> {
    const { data } = await apiClient.delete<{ success: boolean; message?: string }>(
      `/study-sessions/${id}`
    );
    return data.message || 'Study session removed.';
  },
};
