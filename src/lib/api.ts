import type { AppState } from './storage';

// Base du backend : vide = même origine (serveur local / déploiement mono-service).
// Sur Cloudflare Pages (front seul), renseigner VITE_API_BASE=https://ton-backend… au build.
// Repli automatique : sur le déploiement Workers public, le backend est
// le service Render (même si la variable de build n'a pas été prise en compte).
const WORKERS_FALLBACK_API = 'https://be-1-3adh.onrender.com';
export const API_BASE = (
  (import.meta.env.VITE_API_BASE as string | undefined) ||
  (typeof window !== 'undefined' && window.location.hostname.endsWith('.workers.dev') ? WORKERS_FALLBACK_API : '')
).replace(/\/$/, '');

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${API_BASE}${url}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    credentials: 'include',
    ...init,
  });
  const contentType = r.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    throw new Error('BACKEND_UNREACHABLE');
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err: any = new Error(data?.message || `Erreur ${r.status}`);
    err.status = r.status;
    err.data = data;
    throw err;
  }
  return data as T;
}

export type User = { id: string; email: string; name: string; provider?: string; avatar_url?: string; isAdmin?: boolean };

export const api = {
  me: () => req<{ user: User | null }>('/api/auth/me'),
  register: (p: { email: string; password: string; name: string }) => req<{ user: User }>('/api/auth/register', { method: 'POST', body: JSON.stringify(p) }),
  login: (p: { email: string; password: string }) => req<{ user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify(p) }),
  logout: () => req<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  getState: () => req<{ state: (Partial<AppState> & { updatedAt?: string }) | null }>('/api/state'),
  putState: (state: AppState) => req<{ ok: boolean; updatedAt: string }>('/api/state', { method: 'PUT', body: JSON.stringify(state) }),
  feedback: (p: { message: string; email?: string; page?: string; rating?: number }) => req<{ ok: boolean }>('/api/feedback', { method: 'POST', body: JSON.stringify(p) }),
  sources: (p: { lat?: number; lng?: number; country?: string }) => {
    const q = new URLSearchParams();
    if (typeof p.lat === 'number') q.set('lat', String(p.lat));
    if (typeof p.lng === 'number') q.set('lng', String(p.lng));
    if (p.country) q.set('country', p.country);
    return req<any>(`/api/sources?${q.toString()}`);
  },
  jobs: () => req<{ ok: boolean; jobs: any[]; sources: any[] }>('/api/jobs'),
  jobsRefresh: () => req<{ ok: boolean; jobs: any[]; sources: any[] }>('/api/jobs/refresh', { method: 'POST' }),
  jobSources: () => req<{ ok: boolean; sources: any[]; summary: any; flux: any[] }>('/api/jobs/sources'),
  adminStudentStats: () => req<{ ok: boolean; stats: any }>('/api/admin/student-stats'),
  adminBackupDb: () => req<{ ok: boolean; file: string; at: string }>('/api/admin/backup-db', { method: 'POST' }),
  oauthStart: (provider: 'google'|'linkedin') => req<{ url: string }>(`/api/auth/${provider}`, { method: 'GET' }),
  oauthLink: (provider: 'google'|'linkedin') => req<{ url: string }>(`/api/auth/link`, { method: 'POST', body: JSON.stringify({ provider }) }),
  oauthUnlink: (provider: 'google'|'linkedin') => req<{ ok: boolean }>(`/api/auth/unlink`, { method: 'POST', body: JSON.stringify({ provider }) }),
};
