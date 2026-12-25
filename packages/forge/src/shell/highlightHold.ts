import { createLatest } from '@weasel-js/registry';
import type { A11yHighlighter } from '../frame/a11yHighlight';

/**
 * Highlight requests for one story host that hold the story shown while they name anything, so a finding focused
 * while the host is out of view still has its element to outline. The latest request wins: one superseded while its
 * hold is pending releases that hold, the hold it replaces is released only once the new one is taken, and a clear
 * lets go after the current task, so moving between findings (a clear, then a new request) never unmounts the story.
 * A story already live is outlined at once.
 */
export function createHighlightHold(
  highlighter: A11yHighlighter,
  show: () => Promise<() => void>,
  isLive: () => boolean,
): { request: (targets: readonly (readonly string[])[]) => void; dispose: () => void } {
  const requests = createLatest();
  let disposed = false;
  let holding: (() => void) | null = null;
  return {
    request(targets) {
      const mine = requests.take();
      if (targets.length === 0) {
        highlighter.show([]);
        const cleared = holding;
        holding = null;
        if (cleared) queueMicrotask(cleared);
        return;
      }
      if (isLive()) highlighter.show(targets);
      void show().then((release) => {
        if (!mine() || disposed) {
          release();
          return;
        }
        const previous = holding;
        holding = release;
        previous?.();
        highlighter.show(targets);
      });
    },
    dispose() {
      disposed = true;
      requests.drop();
      holding?.();
      holding = null;
    },
  };
}
