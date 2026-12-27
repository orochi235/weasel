/**
 * Counts what a mounted tree registers with something that outlives it — listeners, timers, frames, observers,
 * media-query listeners — so a teardown test can mount, unmount and check that the count went back down.
 *
 * A registration counts while its target is reachable without the component: a window still open, a document with
 * an open window (or the ambient one), a node still in such a document, or a media query list (its document keeps one
 * alive while it has listeners). A timer or frame counts while its window is open: a closed one runs no more. A
 * listener on an element the unmount took out of the document goes with that element, so it is not one. Targets are
 * told apart by shape, not by `instanceof`, so a window, document or node from another realm counts as one from this
 * realm does.
 *
 * The ambient global scope is always watched. A same-origin frame or popout a test mounts into is watched too when
 * the test names its window, to `installLeakProbe({ windows })` or later to `watch`: its listeners, timers, frames,
 * observers and media lists are counted as the ambient ones are.
 */
import { act } from '@testing-library/react';
import { nowIn, runAll, watchFrames, watchTimer, type Clocks, type Pending } from './leak/clocks';
import { watchListeners } from './leak/listeners';
import { watchMedia } from './leak/media';
import { watchObservers } from './leak/observers';
import { ambient, collected, LEAK_KINDS, type LeakKind, type Live, type Patch, type Replace, type Scope } from './leak/records';

export { LEAK_KINDS, type LeakKind, type Live } from './leak/records';

export interface LeakProbe {
  /** Every live registration whose target is reachable. */
  live(): Live[];
  /** Runs every timeout and frame callback pending, then the ones those queue, up to `rounds` deep. */
  flush(rounds?: number): void;
  /** Watches another window, such as a frame or popout opened after the probe was installed. `restore` undoes it. */
  watch(win: Window): void;
  /** Puts back everything the probe replaced, in every window it watches. */
  restore(): void;
}

export interface LeakProbeOptions {
  /** Windows to watch beside the ambient global scope: same-origin frames or popouts the test mounts into. */
  windows?: readonly Window[];
}

/**
 * Install the probe. Everything registered from here on is tracked, in the ambient global scope and in each of
 * `options.windows`; call `restore` when done.
 */
export function installLeakProbe(options: LeakProbeOptions = {}): LeakProbe {
  const records = new Set<Live>();
  const undo: (() => void)[] = [];
  const own: (() => void)[] = [];
  const replace: Replace = (obj, key, value) => {
    const had = Object.prototype.hasOwnProperty.call(obj, key);
    const prev = obj[key];
    obj[key] = value;
    undo.push(() => {
      if (had) obj[key] = prev;
      else delete obj[key];
    });
  };
  const clocks: Clocks[] = [];
  // The ambient scope and its window are one: a jsdom environment's global scope holds the window's methods bound,
  // and patching the window as well would count each registration twice.
  const watched = new Set<unknown>([globalThis, ambient('window')]);
  const watchScope = (scope: Scope): void => {
    const patch: Patch = { scope, records, replace, teardown: (fn) => own.push(fn) };
    const pending = new Map<number, Pending>();
    const frames = new Map<number, Pending>();
    clocks.push({ scope, pending, frames });
    const listeners = watchListeners(patch);
    watchTimer(patch, pending, 'timeout', 'setTimeout', 'clearTimeout');
    watchTimer(patch, pending, 'interval', 'setInterval', 'clearInterval');
    watchFrames(patch, frames);
    watchObservers(patch);
    watchMedia(patch, listeners);
  };
  const watch = (win: Window): void => {
    if (watched.has(win)) return;
    watched.add(win);
    watchScope(win as unknown as Scope);
  };
  watchScope(globalThis as Scope);
  for (const win of options.windows ?? []) watch(win);

  return {
    watch,
    live() {
      for (const r of records) if (collected(r)) records.delete(r);
      return [...records].filter((r) => r.held());
    },
    flush(rounds = 20) {
      for (let i = 0; i < rounds; i++) {
        let ran = 0;
        act(() => {
          for (const { scope, pending, frames } of clocks) {
            ran += runAll(pending, { scope, records }) + runAll(frames, { scope, records }, nowIn(scope));
          }
        });
        if (ran === 0) return;
      }
    },
    restore() {
      // The probe's own registrations first, through methods still patched, so a probe installed around this one
      // hears them go; then the patches.
      while (own.length) own.pop()!();
      for (const { pending, frames } of clocks) {
        for (const p of [...pending.values(), ...frames.values()]) p.clear();
        pending.clear();
        frames.clear();
      }
      records.clear();
      while (undo.length) undo.pop()!();
    },
  };
}

/** Kinds that re-arm under a new registration each time they fire, so a chain kept for good is told by its count. */
const REARMED: ReadonlySet<LeakKind> = new Set(['timeout', 'frame']);

/**
 * The registrations live in `after` that `before` did not hold, as a line per kind: any new one, or for a timeout or a
 * frame, only a count that grew. A new listener standing in for one taken down is still a new one left behind.
 */
export function grownSince(before: readonly Live[], after: readonly Live[]): string[] {
  const out: string[] = [];
  const held = new Set(before);
  for (const kind of LEAK_KINDS) {
    const was = before.filter((r) => r.kind === kind).length;
    const now = after.filter((r) => r.kind === kind);
    const added = now.filter((r) => !held.has(r));
    if (REARMED.has(kind) ? now.length <= was : added.length === 0) continue;
    out.push(`${kind} ${was} → ${now.length}: ${added.map((r) => `${r.what}\n${r.stack()}`).join('\n')}`);
  }
  return out;
}
