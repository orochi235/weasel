import { getImageBitmap, imageStatus, isBitmapSrc, releaseImage, subscribeImageReady } from '@weasel-js/core';
import { releaseImageSource } from '@weasel-js/core/renderer';
import { useEffect, useMemo, useRef } from 'react';
import { useReleaseOnUnmount } from './releaseOnUnmount';

type Image = { src: string; previous?: string };
const slotKeys = new WeakMap<Image, string>();

/** Identifies an unnamed image slot within a particular body row structure. */
export function imageSlot<T extends Image>(image: T, key: string): T {
  slotKeys.set(image, key);
  return image;
}

type WithImage = { id?: unknown; data?: unknown };

const imageOf = (s: WithImage): Image | undefined => {
  const image = (s.data as { image?: { src?: unknown; previous?: unknown } } | undefined)?.image;
  return typeof image?.src === 'string' ? image as Image : undefined;
};

const ready = (src: string | undefined) => (src !== undefined && imageStatus(src) === 'ready' ? src : undefined);

/**
 * `specs`, each image whose `src` differs from the one `before` gave its id carrying the last
 * picture that node had decoded as `previous`, which the image painter draws until the new one
 * decodes. A node that has never decoded one carries none.
 */
export function withPreviousImages<T extends WithImage>(specs: readonly T[], before: ReadonlyMap<unknown, Image>): T[] {
  return specs.map((s) => {
    const image = imageOf(s);
    const was = image === undefined ? undefined : before.get(s.id);
    if (image === undefined || was === undefined || slotKeys.get(image) !== slotKeys.get(was)) return s;
    // Only a picture still decoded stands in: one released since, after its replacement failed, draws nothing.
    const previous = was.src === image.src ? ready(was.previous) : ready(was.src) ?? ready(was.previous);
    if (previous === undefined || previous === image.previous) return s;
    const held = { ...image, previous };
    const key = slotKeys.get(image);
    if (key !== undefined) imageSlot(held, key);
    return { ...s, data: { ...(s.data as object), image: held } };
  });
}

/** The images `specs` still need: every `src`, and a `previous` standing in for one still on its way.
 *  Once `src` fails the painter draws the failure, not `previous`. */
export function imagesNeeded(specs: readonly WithImage[]): Set<string> {
  const out = new Set<string>();
  for (const s of specs) {
    const image = imageOf(s);
    if (image === undefined) continue;
    out.add(image.src);
    if (image.previous === undefined) continue;
    const status = imageStatus(image.src);
    if (status === 'idle' || status === 'loading') out.add(image.previous);
  }
  return out;
}

/** `specs` with each swapped picture held over until its replacement decodes ({@link withPreviousImages}). */
export function useHeldImages<T extends WithImage>(specs: readonly T[]): T[] {
  const last = useRef<ReadonlyMap<unknown, Image>>(new Map());
  const out = useMemo(() => withPreviousImages(specs, last.current), [specs]);
  useEffect(() => {
    last.current = new Map(out.flatMap((s) => {
      const image = imageOf(s);
      return image === undefined ? [] : [[s.id, image] as const];
    }));
  }, [out]);
  return out;
}

const holds = new Map<string, number>();

function takeHold(src: string): void {
  holds.set(src, (holds.get(src) ?? 0) + 1);
}

function dropHold(src: string): void {
  const count = holds.get(src);
  if (count === undefined) return;
  if (count > 1) {
    holds.set(src, count - 1);
    return;
  }
  holds.delete(src);
  releaseHeldImage(src);
}

/**
 * Let go of `src` once no diagram needs it. A loaded source is forgotten (`releaseImage`), and one still drawn
 * elsewhere loads again on its next draw. A `bitmapSrc` name is its maker's, and a retired name never
 * loads again, so for one of those only the texture is freed: the next draw uploads it again.
 */
function releaseHeldImage(src: string): void {
  if (!isBitmapSrc(src)) {
    releaseImage(src);
    return;
  }
  const bitmap = imageStatus(src) === 'ready' ? getImageBitmap(src) : undefined;
  if (bitmap !== undefined) releaseImageSource(bitmap);
}

/**
 * Frees each image `specs` stop needing — one no longer drawn, or a held-over picture once its
 * replacement has decoded — and every one they need on unmount ({@link releaseHeldImage}). The image
 * cache only drops bitmaps once their bytes pass its budget, and never counts the decoded source or
 * its key, so a view whose images change often would otherwise keep every one it has shown until then.
 */
export function useReleasedImages(specs: readonly WithImage[]): void {
  const held = useRef<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const settle = () => {
      const now = imagesNeeded(specs);
      for (const src of now) if (!held.current.has(src)) takeHold(src);
      for (const src of held.current) if (!now.has(src)) dropHold(src);
      held.current = now;
    };
    settle();
    return subscribeImageReady(settle);
  }, [specs]);
  useReleaseOnUnmount(held, dropHold);
}
