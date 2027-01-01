import type { ClampedRasterPlan } from '@weasel-js/renderer/internal';

function runs(start: number, length: number, extent: number) {
  const first = Math.min(length, Math.max(0, -start));
  const middle = Math.max(0, Math.min(length - first, extent - Math.max(start, 0)));
  return [
    { src: 0, size: 1, at: 0, length: first },
    { src: Math.max(start, 0), size: middle, at: first, length: middle },
    { src: extent - 1, size: 1, at: first + middle, length: length - first - middle },
  ].filter((run) => run.length > 0);
}

/** Encode the padded crop once so its edge repetitions are covered by a single SVG clip. */
export function clampedHref(image: ImageBitmap, plan: ClampedRasterPlan): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = plan.width;
  canvas.height = plan.height;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = false;
    const ys = runs(plan.y, plan.height, image.height);
    for (const x of runs(plan.x, plan.width, image.width)) {
      for (const y of ys) {
        ctx.drawImage(image, x.src, y.src, x.size, y.size, x.at, y.at, x.length, y.length);
      }
    }
    const png = canvas.toDataURL();
    return png === 'data:,' ? null : png;
  } catch {
    return null;
  } finally {
    canvas.width = canvas.height = 0;
  }
}
