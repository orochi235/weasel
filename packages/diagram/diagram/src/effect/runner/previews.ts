import type { EffectRun } from '../types';

/** What a runner shows: a run, or none. */
interface ShownState {
  readonly run: EffectRun | undefined;
}

export function previewsOf(run: EffectRun): ImageBitmap[] {
  return Object.values(run.stages).flatMap((s) => Object.values(s.previews ?? {}));
}

export function closeBitmaps(bitmaps: readonly ImageBitmap[]): void {
  for (const b of new Set(bitmaps)) b.close();
}

/** How strongly a holder says who frees a value; the strongest claim made while it is held decides. */
const CLAIM = { none: 0, close: 1, dispose: 2, borrowed: 3 };

/** Who holds each value and preview, by identity: each is freed once, when its last hold goes. */
export function createPreviewLedger() {
  const entries = new Map<unknown, { holds: number; claim: number; free: () => void }>();
  const letGo = (value: unknown): void => {
    const entry = entries.get(value)!;
    if (--entry.holds > 0) return;
    entries.delete(value);
    try {
      entry.free();
    } catch (err) {
      // Reported as an uncaught error would be, so one bad disposer neither strands the rest nor the run.
      queueMicrotask(() => { throw err; });
    }
  };
  return {
    hold(previews: readonly ImageBitmap[] = []) {
      const held = new Set<unknown>();
      const take = (value: unknown, claim: number, free: () => void): boolean => {
        const entry = entries.get(value) ?? { holds: 0, claim: CLAIM.none, free: () => {} };
        entries.set(value, entry);
        if (claim > entry.claim) Object.assign(entry, { claim, free });
        if (held.has(value)) return false;
        held.add(value);
        entry.holds++;
        return true;
      };
      const add = (bitmap: ImageBitmap): boolean => take(bitmap, CLAIM.close, () => bitmap.close());
      const remove = (value: unknown): void => {
        if (held.delete(value)) letGo(value);
      };
      for (const bitmap of previews) add(bitmap);
      return {
        /** Holds a preview, and answers whether this hold had it not. */
        add,
        /** Holds a value a run made, freed by `dispose` when its kind has one. */
        own: (value: unknown, dispose: (() => void) | undefined) => {
          take(value, dispose === undefined ? CLAIM.none : CLAIM.dispose, dispose ?? (() => {}));
        },
        /** Holds a value that is someone else's to free. */
        borrow: (value: unknown) => { take(value, CLAIM.borrowed, () => {}); },
        remove,
        release: () => { for (const value of held) remove(value); },
      };
    },
  };
}

/** The previews of published runs, held until a state that shows a later run, or a later clear, is drawn. */
export function publishedPreviews(ledger: ReturnType<typeof createPreviewLedger>) {
  /** What releases each run still held, oldest first. */
  const releases: Array<() => void> = [];
  let released = 0;
  /** How many runs were published before what each state shows. */
  const before = new WeakMap<ShownState, number>();
  const releaseTo = (count: number) => {
    for (const release of releases.splice(0, count - released)) release();
    released = count;
  };
  return {
    add(run: EffectRun) {
      releases.push(ledger.hold(previewsOf(run)).release);
    },
    /** Takes a new state, which shows the run added last or none. */
    note(state: ShownState) {
      before.set(state, released + releases.length - (state.run === undefined ? 0 : 1));
    },
    drawn(state: ShownState) {
      const count = before.get(state);
      if (count !== undefined && count > released) releaseTo(count);
    },
    release() {
      releaseTo(released + releases.length);
    },
  };
}
