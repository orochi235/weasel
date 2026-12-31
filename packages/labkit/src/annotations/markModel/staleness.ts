/**
 * Whether a stored mark still describes the picture the current config
 * produces. A target names the config keys its positions depend on, and hands
 * over whatever else they do; labkit snapshots and compares them without
 * knowing what any of them mean.
 */

import { deepEqual, getOwn } from '@weasel-js/registry';
import { configValueAt, hasConfigPath, setOwn } from '../../config/path';
import type { AnnotationData, AnnotationTargetInfo } from '../types';

/** The half of a target that dates a mark. */
export type PositionSource = Pick<AnnotationTargetInfo, 'positionDependsOn' | 'positionValues'>;

/** The half of a mark that says what it was made against. */
export type SeenPosition = Pick<AnnotationData, 'seen' | 'positionValues'>;

/** What a mark made on `target` now is dated by. Each value is copied as it is captured: a snapshot holding the
 *  instrument's own object would change with it, and could date nothing. */
export function seenPosition(target: PositionSource | undefined, config: unknown): SeenPosition {
  const values: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(target?.positionValues ?? {})) {
    if (value !== undefined) setOwn(values, name, structuredClone(value));
  }
  return {
    seen: seenValues(config, target?.positionDependsOn ?? []),
    ...(Object.keys(values).length > 0 ? { positionValues: values } : {}),
  };
}

/** Whether the picture `target` draws now has moved under `mark`, by config or by value. */
export function isMarkStale(
  mark: SeenPosition,
  config: unknown,
  target: PositionSource | undefined,
): boolean {
  const { positionDependsOn = [], positionValues = {} } = target ?? {};
  // `undefined` is compared with nothing, as a snapshot keeps nothing for it: `{ from: undefined }` is `{}`.
  const supplied = Object.keys(positionValues).filter(
    (k) => getOwn(positionValues, k) !== undefined,
  );
  return (
    isStale(mark.seen, config, positionDependsOn) ||
    changed(mark.positionValues ?? {}, supplied, (k) => getOwn(positionValues, k))
  );
}

/** Whether any of `keys` that `seen` holds has another value now. */
function changed(
  seen: Readonly<Record<string, unknown>>,
  keys: readonly string[],
  now: (key: string) => unknown,
): boolean {
  return keys.some((k) => Object.hasOwn(seen, k) && !deepEqual(seen[k], now(k)));
}

/** The values of `keys` in `config`, each a dotted path, copied for storing beside a new mark. Keys the
 *  config does not carry are omitted rather than stored as undefined, so the
 *  snapshot says what was known rather than what was asked. */
export function seenValues(config: unknown, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    if (hasConfigPath(config, k)) setOwn(out, k, structuredClone(configValueAt(config, k)));
  }
  return out;
}

/**
 * Whether the picture moved under the mark.
 *
 * Only keys present in `seen` are compared. A mark filed before its target
 * declared a new dependency must not go stale retroactively: nothing can know
 * what that key was at the time, and guessing would grey out every old mark
 * the first time a target grows a key.
 */
export function isStale(
  seen: Readonly<Record<string, unknown>> | undefined,
  config: unknown,
  keys: readonly string[],
): boolean {
  if (!seen || keys.length === 0) return false;
  if (config === null || typeof config !== 'object') return false;
  return changed(seen, keys, (k) => configValueAt(config, k));
}
