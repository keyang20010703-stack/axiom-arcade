import type {
  AdminOverview,
  AdminSettings,
  BootstrapData,
  LeaderboardEntry,
  PublicSettings,
  Question,
  RunResponse,
  RunSubmission,
  Student,
} from './types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  bootstrap: () => request<BootstrapData>('/api/bootstrap'),

  signIn: (payload: { name: string; className: string; forceRandom?: boolean }) =>
    request<{ student: Student }>('/api/students/signin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getStudent: (id: string) => request<{ student: Student }>(`/api/students/${id}`),

  getPlayQuestions: () =>
    request<{ questions: Question[]; settings: PublicSettings }>('/api/questions/play'),

  submitRun: (payload: RunSubmission) =>
    request<RunResponse>('/api/runs/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getLeaderboard: (game: string, className = 'ALL') =>
    request<{ entries: LeaderboardEntry[]; classes: string[] }>(
      `/api/leaderboard?game=${encodeURIComponent(game)}&className=${encodeURIComponent(className)}`
    ),

  // Admin endpoints
  verifyAdmin: (pin: string) =>
    request<{ ok: boolean }>('/api/admin/verify', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),

  getAdminOverview: (pin: string) =>
    request<AdminOverview>('/api/admin/overview', {
      headers: { 'x-teacher-pin': pin },
    }),

  updateSettings: (pin: string, patch: Partial<AdminSettings>) =>
    request<{ settings: AdminSettings }>('/api/admin/settings', {
      method: 'PUT',
      headers: { 'x-teacher-pin': pin },
      body: JSON.stringify(patch),
    }),

  createQuestion: (pin: string, question: Partial<Question>) =>
    request<{ question: Question }>('/api/admin/questions', {
      method: 'POST',
      headers: { 'x-teacher-pin': pin },
      body: JSON.stringify(question),
    }),

  updateQuestion: (pin: string, id: string, patch: Partial<Question>) =>
    request<{ question: Question }>(`/api/admin/questions/${id}`, {
      method: 'PUT',
      headers: { 'x-teacher-pin': pin },
      body: JSON.stringify(patch),
    }),

  deleteQuestion: (pin: string, id: string) =>
    request<{ ok: boolean }>(`/api/admin/questions/${id}`, {
      method: 'DELETE',
      headers: { 'x-teacher-pin': pin },
    }),

  importQuestions: (pin: string, items: Record<string, string | number>[]) =>
    request<{ added: number }>('/api/admin/questions/import', {
      method: 'POST',
      headers: { 'x-teacher-pin': pin },
      body: JSON.stringify({ items }),
    }),

  uploadImage: (pin: string, dataUrl: string, filename: string) =>
    request<{ url: string }>('/api/admin/uploads', {
      method: 'POST',
      headers: { 'x-teacher-pin': pin },
      body: JSON.stringify({ dataUrl, filename }),
    }),

  updateStudent: (
    pin: string,
    id: string,
    patch: { name?: string; className?: string; resetScores?: boolean }
  ) =>
    request<{ student: Student }>(`/api/admin/students/${id}`, {
      method: 'PUT',
      headers: { 'x-teacher-pin': pin },
      body: JSON.stringify(patch),
    }),

  deleteStudent: (pin: string, id: string) =>
    request<{ ok: boolean }>(`/api/admin/students/${id}`, {
      method: 'DELETE',
      headers: { 'x-teacher-pin': pin },
    }),

  resetLeaderboard: (pin: string, resetQuestionStats = false) =>
    request<{ ok: boolean }>('/api/admin/leaderboard/reset', {
      method: 'POST',
      headers: { 'x-teacher-pin': pin },
      body: JSON.stringify({ resetQuestionStats }),
    }),
};
