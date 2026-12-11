import { useEffect, useMemo, useState } from 'react';
import type { Profile } from '../lib/types';
import { loadLycee, saveLycee, computeStats, type LyceeData } from '../lib/lycee';

/**
 * État partagé de l'Espace Lycéen (Notes / Plans / Profil).
 * Persiste sur l'appareil ; classe/série/ville sont synchronisées dans le profil.
 */
export function useLycee(profile: Profile, onProfileChange: (p: Profile) => void) {
  const [data, setData] = useState<LyceeData>(loadLycee);
  const stats = useMemo(() => computeStats(data), [data]);

  useEffect(() => { saveLycee(data); }, [data]);

  const { classe, serie, ville } = data;
  useEffect(() => {
    if (!classe && !serie && !ville) return;
    onProfileChange({ ...profile, diploma: `${classe} ${serie}`.trim(), city: ville || profile.city });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classe, serie, ville]);

  const patch = (p: Partial<LyceeData>) => setData(d => ({ ...d, ...p }));
  return { data, setData, patch, stats };
}
