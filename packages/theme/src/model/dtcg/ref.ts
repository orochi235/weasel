import type { TokenValue } from './types.ts';

const REF = /^\{([^}]+)\}$/;

/** An alias's path: `{color.gray-100}` → group `color`, name `gray-100`; `{gray-100}` names no group. Null for any other value. */
export function refPath(value: TokenValue): { readonly group: string | undefined; readonly name: string } | null {
  if (typeof value !== 'string') return null;
  const m = REF.exec(value.trim());
  if (!m) return null;
  const path = m[1];
  const dot = path.indexOf('.');
  return dot === -1 ? { group: undefined, name: path } : { group: path.slice(0, dot), name: path.slice(dot + 1) };
}

/** `{color.gray-100}` → `gray-100`. The type group is dropped, per the naming rule. */
export function refTarget(value: TokenValue): string | null {
  return refPath(value)?.name ?? null;
}
