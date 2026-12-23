/**
 * Namespaced, opt-in console tracing for the kit.
 *
 * Enable in the browser:
 *
 *   localStorage.setItem('weasel.debug', '*')                 // all namespaces
 *   localStorage.setItem('weasel.debug', 'tools,selection')   // specific ones
 *   localStorage.setItem('weasel.debug', '1')                 // legacy "all"
 *   localStorage.setItem('weasel.debug', 'false')             // off ('0', 'off', 'no' too)
 *
 * `weaseldraw.debug` is read too, after `weasel.debug`; an off or blank value in the
 * first does not override the second, since such a key is skipped.
 *
 * Each call site picks a stable namespace string. Off by default; the flag
 * is read once and cached per page session — reload to pick up a change.
 *
 * The one definition: `@weasel-js/core` and `@weasel-js/ui` pass these on, so
 * every package reads the flag from one cache.
 *
 * Known kit namespaces:
 *   - tools           — active-tool + hotkey transitions (useTools)
 *   - selection       — selection writes (useSelection)
 *   - drag-rect       — useDragRect lifecycle
 *   - drag-radial     — useDragRadial lifecycle
 *   - scene           — restored-op replay gaps (history persistence)
 *   - scene-canvas    — SceneCanvas mount / unmount
 *   - history         — applyOps push, no-op suppression, serialize/restore
 *   - clipboard       — OS clipboard write/read failures, malformed payloads
 *   - ingest          — dropped or pasted content no handler took; svg's file warnings
 *   - layer-list, property-panel, curve-field, layered-curve-editor,
 *     function-layer  — @weasel-js/ui's components
 */

const KEYS = ['weasel.debug', 'weaseldraw.debug'] as const;
const OFF = new Set(['0', 'false', 'off', 'no']);

interface Cached {
  all: boolean;
  set: Set<string>;
}

let cached: Cached | null = null;

function read(): Cached {
  const empty: Cached = { all: false, set: new Set() };
  try {
    if (typeof localStorage === 'undefined') return empty;
    for (const k of KEYS) {
      const names = (localStorage.getItem(k) ?? '').split(/[\s,]+/).filter(Boolean);
      const only = names.length === 1 ? names[0]!.toLowerCase() : undefined;
      if (names.length === 0 || (only !== undefined && OFF.has(only))) continue;
      if (only === '1' || only === 'true' || names.includes('*')) return { all: true, set: new Set() };
      return { all: false, set: new Set(names) };
    }
    return empty;
  } catch {
    return empty;
  }
}

function get(): Cached {
  if (cached === null) cached = read();
  return cached;
}

/** True when `namespace` (or `*`) is enabled. Pass no argument to test
 *  whether *any* namespace is on (legacy global-flag semantics). */
export function isDebugEnabled(namespace?: string): boolean {
  const c = get();
  if (c.all) return true;
  if (namespace === undefined) return c.set.size > 0;
  return c.set.has(namespace);
}

/** Conditional `console.debug` — no-op unless `namespace` (or `*`) is enabled.
 *  Each call is prefixed with `[namespace]` so the source is searchable. */
export function dlog(namespace: string, ...args: unknown[]): void {
  if (!isDebugEnabled(namespace)) return;
  // eslint-disable-next-line no-console
  console.debug(`[${namespace}]`, ...args);
}

/** Conditional `console.warn` — like `dlog` but at warn level. Use for
 *  diagnostics that indicate something worth surfacing during debugging
 *  (e.g. no-op op batches suppressed). */
export function dwarn(namespace: string, ...args: unknown[]): void {
  if (!isDebugEnabled(namespace)) return;
  console.warn(`[${namespace}]`, ...args);
}
