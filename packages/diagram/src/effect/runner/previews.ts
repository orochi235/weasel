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

export function createPreviewLedger() {
  const counts = new Map<ImageBitmap, number>();
  return {
    hold(initial: readonly ImageBitmap[] = []) {
      const held = new Set<ImageBitmap>();
      const add = (bitmap: ImageBitmap): boolean => {
        if (held.has(bitmap)) return false;
        held.add(bitmap);
        counts.set(bitmap, (counts.get(bitmap) ?? 0) + 1);
        return true;
      };
      const remove = (bitmap: ImageBitmap): void => {
        if (!held.delete(bitmap)) return;
        const count = counts.get(bitmap)!;
        if (count > 1) counts.set(bitmap, count - 1);
        else {
          counts.delete(bitmap);
          bitmap.close();
        }
      };
      for (const bitmap of initial) add(bitmap);
      return { add, remove, release: () => { for (const bitmap of held) remove(bitmap); } };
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
