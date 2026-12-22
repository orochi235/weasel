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
