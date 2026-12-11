import { useEffect, useRef, useState } from 'react';
import { loadState, saveState, type AppState } from '../lib/storage';
import { api } from '../lib/api';
import type { User } from '../lib/api';

function mergeRemote(s: AppState, remote: any, user: User): AppState {
  const remoteLycee = remote?.lycee;
  const hasRemoteLycee = remoteLycee && (remoteLycee.matieres?.length || remoteLycee.classe);
  return {
    ...s,
    ...remote,
    profile: { ...s.profile, ...(remote?.profile || {}), email: remote?.profile?.email || user.email, firstName: remote?.profile?.firstName || s.profile.firstName || user.name.split(' ')[0] || '' },
    cvStyle: { ...s.cvStyle, ...(remote?.cvStyle || {}) },
    goals: Array.isArray(remote?.goals) ? (remote.goals as any) : s.goals,
    applications: Array.isArray(remote?.applications) ? (remote.applications as any) : s.applications,
    lycee: hasRemoteLycee
      ? {
          ...s.lycee,
          ...remoteLycee,
          psycho: { ...s.lycee.psycho, ...(remoteLycee.psycho || {}) },
          matieres: Array.isArray(remoteLycee.matieres) ? remoteLycee.matieres : s.lycee.matieres,
          jalonsFaits: Array.isArray(remoteLycee.jalonsFaits) ? remoteLycee.jalonsFaits : s.lycee.jalonsFaits,
          voeux: Array.isArray(remoteLycee.voeux) ? remoteLycee.voeux : s.lycee.voeux,
        }
      : s.lycee,
    conversations: (() => {
      const remoteConvs: any[] = Array.isArray(remote?.chatConversations?.conversations) ? remote.chatConversations.conversations : [];
      if (!remoteConvs.length) return s.conversations;
      const byId = new Map<string, any>((s.conversations || []).map(c => [c.id, c]));
      for (const rc of remoteConvs) {
        const local = byId.get(rc.id);
        if (!local || String(rc.updatedAt || '') > String(local.updatedAt || '')) byId.set(rc.id, rc);
      }
      return [...byId.values()].sort((a: any, b: any) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))).slice(0, 30);
    })(),
    activeConversationId: (() => {
      const mergedIds = new Set([...(s.conversations || []).map(c => c.id), ...((remote?.chatConversations?.conversations || []).map((c: any) => c.id))]);
      const remoteActive = remote?.chatConversations?.activeId;
      if (remoteActive && mergedIds.has(remoteActive)) return remoteActive;
      return s.activeConversationId;
    })(),
  };
}

export function useAppState(user: User | null) {
  const [state, setState] = useState<AppState>(() => loadState());
  const hydratedFor = useRef<string | null>(null);
  const skipNextSave = useRef(false);
  const lastEditAt = useRef(0);
  const lastFetchAt = useRef(0);

  // when user logs in, pull remote state
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      if (!user) { hydratedFor.current = null; return; }
      if (hydratedFor.current === user.id) return;
      try {
        const r = await api.getState();
        if (cancelled) return;
        if (r.state) {
          skipNextSave.current = true;
          setState(s => mergeRemote(s, r.state, user));
        } else {
          // push local state up as initial
          const local = loadState();
          const seeded = { ...local, profile: { ...local.profile, email: local.profile.email || user.email, firstName: local.profile.firstName || user.name.split(' ')[0] || '' } };
          if (!cancelled) { setState(seeded); await api.putState(seeded).catch(() => {}); }
        }
        hydratedFor.current = user.id;
      } catch {
        // stay on local state
      }
    }
    hydrate();
    return () => { cancelled = true; };
  }, [user?.id]);

  // Temps réel multi-appareils : au retour sur l'onglet, on recharge la base
  // (sauf modification locale très récente, pour ne pas l'écraser pendant la sync).
  useEffect(() => {
    if (!user) return;
    const currentUser = user;
    async function refetch() {
      if (Date.now() - lastEditAt.current < 3000) return;
      if (Date.now() - lastFetchAt.current < 10000) return;
      lastFetchAt.current = Date.now();
      try {
        const r = await api.getState();
        if (r.state) {
          skipNextSave.current = true;
          setState(s => mergeRemote(s, r.state, currentUser));
        }
      } catch { /* on garde l'état local */ }
    }
    const onFocus = () => { refetch(); };
    const onVis = () => { if (document.visibilityState === 'visible') refetch(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [user?.id]);

  // persist locally always; remotely when logged in (debounced)
  useEffect(() => {
    saveState(state);
    if (skipNextSave.current) { skipNextSave.current = false; return; }
    lastEditAt.current = Date.now();
    if (!user) return;
    const t = setTimeout(() => { api.putState(state).catch(() => {}); }, 800);
    return () => clearTimeout(t);
  }, [state, user?.id]);

  return [state, setState] as const;
}
