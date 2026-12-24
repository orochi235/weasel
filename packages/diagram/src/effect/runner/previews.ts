import type { EffectRun } from '../types';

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

/** Published runs in display order, partitioned by the resets still awaiting acknowledgement. */
export function publishedPreviews(ledger: ReturnType<typeof createPreviewLedger>) {
  const published: Array<{ run: EffectRun; epoch: number; release: () => void }> = [];
  const resets: number[] = [];
  let epoch = 0;
  const releaseBefore = (at: number) => {
    for (const entry of published.splice(0, at)) entry.release();
  };
  return {
    add(run: EffectRun) {
      published.push({ run, epoch, release: ledger.hold(previewsOf(run)).release });
    },
    reset() {
      if (published.at(-1)?.epoch === epoch) resets.push(++epoch);
    },
    drawn(run: EffectRun | undefined) {
      if (run === undefined) {
        const boundary = resets.shift();
        if (boundary === undefined) return;
        const at = published.findIndex((entry) => entry.epoch >= boundary);
        releaseBefore(at < 0 ? published.length : at);
      } else {
        const at = published.findIndex((entry) => entry.run === run);
        if (at < 0) return;
        while (resets[0] !== undefined && resets[0] <= published[at]!.epoch) resets.shift();
        releaseBefore(at);
      }
    },
    release() {
      releaseBefore(published.length);
      resets.length = 0;
    },
  };
}
