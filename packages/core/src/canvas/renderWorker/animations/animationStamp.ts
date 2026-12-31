/**
 * The time an animator call is made, read once for every canvas it goes to: a call fanned out over a stack of
 * worker canvases starts each one's run at the same position.
 */
import type { FrameTime } from '../wire/protocol';

let shared: { at: FrameTime | null } | null = null;

/** Run `fn`, every {@link stampOf} inside it answering the time the first one read. */
export function oneStamp<T>(fn: () => T): T {
  if (shared) return fn();
  shared = { at: null };
  try {
    return fn();
  } finally {
    shared = null;
  }
}

/** The time a call made now carries: `read()`, or the one a surrounding {@link oneStamp} already read. */
export function stampOf(read: () => FrameTime): FrameTime {
  if (!shared) return read();
  return (shared.at ??= read());
}
