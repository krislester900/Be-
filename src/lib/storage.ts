import type { Profile, Goal, Application, CVStyle } from './types';

// v2: intentionally new key so old mock/demo data saved under v1 is discarded (empty by default)
const KEY = 'caphorizon_v2';
const OLD_KEYS = ['caphorizon_v1'];

export interface AppState {
  profile: Profile;
  goals: Goal[];
  applications: Application[];
  cvStyle: CVStyle;
  onboarded: boolean;
}

export const defaultProfile: Profile = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  city: '',
  headline: '',
  targetRole: '',
  targetSalary: 0,
  workMode: 'presentiel',
  availability: '',
  diploma: '',
  bacYear: '',
  specialties: '',
  grades: '',
  qualities: '',
  interests: '',
  skills: [],
  languages: [],
  about: '',
  avatarUrl: '',
  avatarColor: '#0047FF',
  transportMonthly: 0,
  housingMonthly: 0,
  foodMonthly: 0,
  otherMonthly: 0,
  dependents: 0,
  savingsGoal: 0,
  experiences: [],
  education: [],
};

export const defaultGoals: Goal[] = [];
export const defaultApplications: Application[] = [];

export const defaultState: AppState = {
  profile: defaultProfile,
  goals: defaultGoals,
  applications: defaultApplications,
  cvStyle: { template: 'moderne', accent: '#0047FF' },
  onboarded: false,
};

export function loadState(): AppState {
  try {
    OLD_KEYS.forEach(k => localStorage.removeItem(k));
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw);
    return {
      ...defaultState,
      ...parsed,
      profile: { ...defaultProfile, ...(parsed.profile || {}) },
      cvStyle: { ...defaultState.cvStyle, ...(parsed.cvStyle || {}) },
      goals: Array.isArray(parsed.goals) ? parsed.goals : defaultState.goals,
      applications: Array.isArray(parsed.applications) ? parsed.applications : defaultState.applications,
    };
  } catch {
    return defaultState;
  }
}

export function saveState(state: AppState) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function clearSavedState() {
  localStorage.removeItem(KEY);
  OLD_KEYS.forEach(k => localStorage.removeItem(k));
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}
