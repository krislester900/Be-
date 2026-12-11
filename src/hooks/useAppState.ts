import { useEffect, useRef, useState } from 'react';
import { loadState, saveState, type AppState } from '../lib/storage';
import { api } from '../lib/api';
import type { User } from '../lib/api';

export function useAppState(user: User | null) {
  const [state, setState] = useState<AppState>(() => loadState());
  const hydratedFor = useRef<string | null>(null);
  const skipNextSave = useRef(false);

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
          setState(s => ({
            ...s,
            ...r.state,
            profile: { ...s.profile, ...(r.state?.profile || {}), email: r.state?.profile?.email || user.email, firstName: r.state?.profile?.firstName || s.profile.firstName || user.name.split(' ')[0] || '' },
            cvStyle: { ...s.cvStyle, ...(r.state?.cvStyle || {}) },
            goals: Array.isArray(r.state?.goals) ? (r.state!.goals as any) : s.goals,
            applications: Array.isArray(r.state?.applications) ? (r.state!.applications as any) : s.applications,
          }));
        } else {
          // push local state up as initial
          const local = loadState();
          const seeded = { ...local, profile: { ...local.profile, email: local.profile.email || user.email, firstName: local.profile.firstName || user.name.split(' ')[0] || '' } };
          if (!cancelled) { setState(seeded); await api.putState(seeded).catch(()=>{}); }
        }
        hydratedFor.current = user.id;
      } catch {
        // stay on local state
      }
    }
    hydrate();
    return () => { cancelled = true; };
  }, [user?.id]);

  // persist locally always; remotely when logged in (debounced)
  useEffect(() => {
    saveState(state);
    if (!user) return;
    if (skipNextSave.current) { skipNextSave.current = false; return; }
    const t = setTimeout(() => { api.putState(state).catch(() => {}); }, 800);
    return () => clearTimeout(t);
  }, [state, user?.id]);

  return [state, setState] as const;
}
