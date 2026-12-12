import type { Profile, Goal, Application, CVStyle } from './types';
import { DEFAULT_LYCEE, LYCEE_STORAGE_KEY, type LyceeData } from './lycee';

export type ChatMessage = { id: string; role: 'user' | 'agent'; text: string };
export type Conversation = { id: string; title: string; updatedAt: string; messages: ChatMessage[]; archived?: boolean };

// v2: intentionally new key so old mock/demo data saved under v1 is discarded (empty by default)
const KEY = 'caphorizon_v2';
const OLD_KEYS = ['caphorizon_v1'];

export interface AppState {
  profile: Profile;
  goals: Goal[];
  applications: Application[];
  cvStyle: CVStyle;
  onboarded: boolean;
  lycee: LyceeData;
  conversations: Conversation[];
  activeConversationId: string | null;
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
  lycee: JSON.parse(JSON.stringify(DEFAULT_LYCEE)),
  conversations: [],
  activeConversationId: null,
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
      lycee: {
        ...JSON.parse(JSON.stringify(DEFAULT_LYCEE)),
        ...(parsed.lycee || {}),
        psycho: { ...DEFAULT_LYCEE.psycho, ...(parsed.lycee?.psycho || {}) },
        matieres: Array.isArray(parsed.lycee?.matieres) ? parsed.lycee.matieres : [],
        jalonsFaits: Array.isArray(parsed.lycee?.jalonsFaits) ? parsed.lycee.jalonsFaits : [],
        voeux: Array.isArray(parsed.lycee?.voeux) ? parsed.lycee.voeux : [],
      },
      conversations: (() => {
        const cleanMsgs = (arr: any) => Array.isArray(arr)
          ? arr.filter((m: any) => m && (m.role === 'user' || m.role === 'agent') && typeof m.text === 'string').slice(-80)
          : [];
        if (Array.isArray(parsed.conversations) && parsed.conversations.length) {
          return parsed.conversations.slice(0, 60).map((c: any) => ({
            id: String(c?.id || 'conv'), title: String(c?.title || 'Conversation'), updatedAt: String(c?.updatedAt || ''), messages: cleanMsgs(c?.messages), archived: c?.archived === true,
          }));
        }
        const legacy = cleanMsgs(parsed.chatMessages);
        return legacy.length ? [{ id: 'conv-default', title: 'Conversation', updatedAt: '', messages: legacy }] : [];
      })(),
      activeConversationId: typeof parsed.activeConversationId === 'string' ? parsed.activeConversationId : null,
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
  localStorage.removeItem(LYCEE_STORAGE_KEY);
  localStorage.removeItem('caphorizon_chat_v1');
  localStorage.removeItem('caphorizon_conversations_v1');
  OLD_KEYS.forEach(k => localStorage.removeItem(k));
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}
