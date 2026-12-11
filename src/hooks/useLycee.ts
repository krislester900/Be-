import { useEffect, useMemo, useRef, useState } from 'react';
import type { Profile } from '../lib/types';
import { loadLycee, saveLycee, computeStats, DEFAULT_LYCEE, LYCEE_STORAGE_KEY, type LyceeData } from '../lib/lycee';

function hasLyceeData(l?: Partial<LyceeData> | null): boolean {
  return Boolean(l && (l.classe || (Array.isArray(l.matieres) && l.matieres.length) || (Array.isArray(l.voeux) && l.voeux.length)));
}
function mergeWithDefaults(l?: Partial<LyceeData> | null): LyceeData {
  return {
    ...JSON.parse(JSON.stringify(DEFAULT_LYCEE)),
    ...(l || {}),
    psycho: { ...DEFAULT_LYCEE.psycho, ...(l?.psycho || {}) },
    matieres: Array.isArray(l?.matieres) ? l.matieres : [],
    jalonsFaits: Array.isArray(l?.jalonsFaits) ? l.jalonsFaits : [],
    voeux: Array.isArray(l?.voeux) ? l.voeux : [],
  };
}

/**
 * État partagé de l'Espace Lycéen (Notes / Plans / Profil).
 * Source appareil : localStorage (instantané). Source compte : l'état synchronisé
 * (AppState.lycee -> base SQLite) dès qu'elle contient des données — chaque
 * modification est publiée dans les deux, donc l'agent et les autres appareils
 * voient la même chose, en temps réel.
 */
export function useLycee(
  profile: Profile,
  onProfileChange: (p: Profile) => void,
  syncedLycee?: LyceeData | null,
  onSyncedLyceeChange?: (l: LyceeData) => void,
) {
  const [data, setData] = useState<LyceeData>(() => (hasLyceeData(syncedLycee) ? mergeWithDefaults(syncedLycee) : loadLycee()));
  const stats = useMemo(() => computeStats(data), [data]);
  const dataJsonRef = useRef(JSON.stringify(data));

  useEffect(() => { saveLycee(data); }, [data]);

  // Adoption des données synchronisées plus récentes (autre appareil / retour serveur)
  useEffect(() => {
    if (hasLyceeData(syncedLycee) && JSON.stringify(syncedLycee) !== dataJsonRef.current) {
      const merged = mergeWithDefaults(syncedLycee);
      dataJsonRef.current = JSON.stringify(merged);
      setData(merged);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncedLycee]);

  // Auto-actualisation : si les notes/plan sont modifiés dans un autre onglet
  // ou une autre page, cette page se met à jour toute seule.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LYCEE_STORAGE_KEY) {
        const fresh = loadLycee();
        dataJsonRef.current = JSON.stringify(fresh);
        setData(fresh);
      }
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

  const patch = (p: Partial<LyceeData>) => {
    const next: LyceeData = { ...data, ...p, psycho: p.psycho || data.psycho };
    dataJsonRef.current = JSON.stringify(next);
    setData(next);
    saveLycee(next);
    onSyncedLyceeChange?.(next);
  };
  return { data, setData, patch, stats };
}
