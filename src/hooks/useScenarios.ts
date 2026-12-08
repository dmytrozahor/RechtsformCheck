import { useCallback, useState } from 'react';
import type { Inputs } from '../engine';

export interface Scenario { id: string; name: string; inputs: Inputs }
const KEY = 'rechtsformcheck.scenarios.v1';
export const MAX_SCENARIOS = 3;

function read(): Scenario[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.slice(0, MAX_SCENARIOS) : [];
  } catch { return []; }
}
function write(list: Scenario[]) {
  try { window.localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage unavailable (private mode): keep in memory */ }
}

/** Up to 3 named scenarios, persisted in localStorage (failures tolerated). */
export function useScenarios() {
  const [list, setList] = useState<Scenario[]>(read);
  const save = useCallback((name: string, inputs: Inputs) => {
    setList((cur) => {
      if (cur.length >= MAX_SCENARIOS) return cur;
      const next = [...cur, { id: String(Date.now()), name: name.trim() || `Szenario ${cur.length + 1}`, inputs }];
      write(next);
      return next;
    });
  }, []);
  const remove = useCallback((id: string) => {
    setList((cur) => { const next = cur.filter((s) => s.id !== id); write(next); return next; });
  }, []);
  return { list, save, remove, full: list.length >= MAX_SCENARIOS };
}
