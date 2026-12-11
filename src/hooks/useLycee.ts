import { useEffect, useMemo, useState } from 'react';
import type { Profile } from '../lib/types';
import { loadLycee, saveLycee, computeStats, LYCEE_STORAGE_KEY, type LyceeData } from '../lib/lycee';

/**
 * État partagé de l'Espace Lycéen (Notes / Plans / Profil).
 * Persiste sur l'appareil ; classe/série/ville sont synchronisées dans le profil.
 */
export function useLycee(profile: Profile, onProfileChange: (p: Profile) => void) {
  const [data, setData] = useState<LyceeData>(loadLycee);
  const stats = useMemo(() => computeStats(data), [data]);

  useEffect(() => { saveLycee(data); }, [data]);

  // Auto-actualisation : si les notes/plan sont modifiés dans un autre onglet
  // ou une autre page, cette page se met à jour toute seule.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LYCEE_STORAGE_KEY) setData(loadLycee());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const { classe, serie, ville } = data;
  useEffect(() => {
    if (!classe && !serie && !ville) return;
    onProfileChange({ ...profile, diploma: `${classe} ${serie}`.trim(), city: ville || profile.city });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classe, serie, ville]);

  const patch = (p: Partial<LyceeData>) => setData(d => ({ ...d, ...p }));
  return { data, setData, patch, stats };
}
