import { imageReadFrame, liveImageReadFrames } from '../cache/GLImageCache';

/** Failures kept to avoid loading a broken source on every read. Visible failures can exceed this target. */
const MAX_FAILED_IMAGES = 256;

export interface FailureReads {
  readonly frames: WeakSet<object>;
  read: number;
  unscopedRead?: number;
}

const failed = new Map<string, FailureReads>();
let readsAtLastFailure = 0;

export function recordFailureRead(read: number, info: FailureReads = { frames: new WeakSet(), read }): FailureReads {
  const frame = imageReadFrame();
  if (frame) info.frames.add(frame);
  else info.unscopedRead = read;
  info.read = read;
  return info;
}

export function noteFailedRead(src: string, read: number): void {
  const info = recordFailureRead(read, failed.get(src));
  failed.delete(src);
  failed.set(src, info);
}

export function forgetFailure(src: string): boolean {
  return failed.delete(src);
}

/** Evict the least recently read failures while sparing each renderer's latest frame and recent unclaimed reads. */
export function addFailure(src: string, reads: number, info: FailureReads): string[] {
  failed.set(src, info);
  const previous = readsAtLastFailure;
  readsAtLastFailure = reads;
  const dropped: string[] = [];
  if (failed.size <= MAX_FAILED_IMAGES) return dropped;
  const live = liveImageReadFrames();
  const byRead = [...failed].sort(([, a], [, b]) => a.read - b.read);
  for (const [oldest, { unscopedRead, frames }] of byRead) {
    if (failed.size <= MAX_FAILED_IMAGES) break;
    if (oldest === src || (unscopedRead ?? 0) > previous || live.some((frame) => frames.has(frame))) continue;
    failed.delete(oldest);
    dropped.push(oldest);
  }
  return dropped;
}

/** @internal test seam. */
export function _resetFailedImagesForTests(): void {
  failed.clear();
  readsAtLastFailure = 0;
}
