import { framesBegunSince, markFramesBegun, type FrameMarks } from '../cache/GLImageCache';

/** Failures kept, so a broken `src` is not loaded again at every read. A target: those still read are kept past it. */
const MAX_FAILED_IMAGES = 256;
/** A painter reads before the render that draws what it read, so the frame begun next is still the reading one. */
const UNREAD_FRAMES = 2;

/** When a failed source was last read, or failed if nothing has read it since. */
interface LastRead { read: number; readonly frames: FrameMarks }

/** The sources whose load failed, least recently read first. */
const failed = new Map<string, LastRead>();
let readsAtLastFailure = 0;

/** Count `src`, whose load failed, as read at `read`, the cache's count of reads. */
export function noteFailedRead(src: string, read: number): void {
  const last = failed.get(src) ?? { read, frames: new WeakMap() };
  last.read = read;
  markFramesBegun(last.frames);
  failed.delete(src);
  failed.set(src, last);
}

export function forgetFailure(src: string): boolean {
  return failed.delete(src);
}

/** Record that `src` failed to load, at `reads` reads of the cache, and take out and return the failures to forget:
 *  the least recently read past {@link MAX_FAILED_IMAGES}, sparing any a scene may still be reading. That is one read
 *  in a live renderer's last frames or, where no renderer is live, since the failure before this one. */
export function addFailure(src: string, reads: number): string[] {
  noteFailedRead(src, reads);
  const dropped: string[] = [];
  for (const [oldest, { read, frames }] of failed) {
    if (failed.size <= MAX_FAILED_IMAGES) break;
    const begun = framesBegunSince(frames, undefined, () => false);
    if (begun === undefined ? read > readsAtLastFailure : begun < UNREAD_FRAMES) break;
    failed.delete(oldest);
    dropped.push(oldest);
  }
  readsAtLastFailure = reads;
  return dropped;
}

/** @internal test seam. */
export function _resetFailedImagesForTests(): void {
  failed.clear();
  readsAtLastFailure = 0;
}
