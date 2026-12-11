import { useEffect, useState } from 'react';
import { loadState, saveState, type AppState } from '../lib/storage';

export function useAppState() {
  const [state, setState] = useState<AppState>(() => loadState());

  useEffect(() => {
    saveState(state);
  }, [state]);

  return [state, setState] as const;
}
