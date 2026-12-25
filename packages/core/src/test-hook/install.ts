// src/test-hook/install.ts
import { createTestHook } from './createTestHook';
import type { TestHookRefs, WeaselTestHook } from './types';
import { isDev } from '@weasel-js/react';

/** Hooks of the canvases mounted now, oldest first; `window.__weaselTest` is the first. Kept on `window` under a
 *  registry symbol, so a hot-reloaded copy of this module shares the list rather than starting an empty one. */
const LIVE = Symbol.for('weasel.testHook.live');
type LiveWindow = Window & { [LIVE]?: WeaselTestHook[] };
const liveList = (): readonly WeaselTestHook[] => (window as LiveWindow)[LIVE] ?? [];
const ownLiveList = (): WeaselTestHook[] => ((window as LiveWindow)[LIVE] ??= []);

/** Make a hook for this canvas and return it iff
 *    - `isDev()`, so never in a production build, AND
 *    - the URL contains `?test=1`, AND
 *    - `window.__weaselTest` is not held by something other than a canvas.
 *  Otherwise returns null and does not touch `window`. `window.__weaselTest`
 *  answers for the earliest canvas still mounted; the caller hands its hook to
 *  `releaseTestHook` when it unmounts. */
export function installTestHookIfRequested(refs: TestHookRefs): WeaselTestHook | null {
  if (typeof window === 'undefined') return null;
  // Defense in depth: even if the call-site gate is bypassed, never expose
  // the hook in production.
  if (!isDev()) return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get('test') !== '1') return null;
  if (window.__weaselTest && window.__weaselTest !== liveList()[0]) return null;
  const hook = createTestHook(refs);
  const live = ownLiveList();
  live.push(hook);
  window.__weaselTest = live[0];
  return hook;
}

/** Drop `hook`; if it held `window.__weaselTest`, the next canvas's hook takes over. */
export function releaseTestHook(hook: WeaselTestHook): void {
  if (typeof window === 'undefined') return;
  const live = (window as LiveWindow)[LIVE];
  const i = live ? live.indexOf(hook) : -1;
  if (!live || i < 0) return;
  const owned = window.__weaselTest === hook;
  live.splice(i, 1);
  if (!owned) return;
  if (live.length > 0) window.__weaselTest = live[0];
  else delete window.__weaselTest;
}
