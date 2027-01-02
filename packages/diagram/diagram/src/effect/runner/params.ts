import type { EffectParam, EffectStage } from '../types';

/** What a param is addressed by: its id, or its label when it has none. */
export const paramKey = (p: EffectParam): string => p.id ?? p.label;

/** A stage's params by `paramKey`, each its control's value or its display value; of two with one key, the first's. */
export function paramValues(stage: EffectStage): Record<string, unknown> {
  const values = new Map<string, unknown>();
  for (const p of stage.params ?? []) {
    const key = paramKey(p);
    if (!values.has(key)) values.set(key, p.control?.value ?? p.value);
  }
  return Object.fromEntries(values);
}
