import { createContext } from 'react';

/** Which of a section's controls is meant: the Dock button on its torn-out panel, or the Undock button on its
 *  docked bar. */
export type DockControl = 'dock' | 'undock';

/**
 * Hands focus across a dock or an undock. Either press unmounts the focused button, and with it, for the last
 * section of a floating sidebar, the whole panel, leaving focus on the body. The section's control on its new side
 * takes focus as it mounts, which can be a commit after the press; failing that, the trial does.
 */
export interface DockFocusHandoff {
  /** The control for `sectionId` was pressed, and the section is moving so that `to` is its control. */
  moved(sectionId: string, to: DockControl): void;
  /** `el`, the `at` control for `sectionId`, has mounted; it takes focus if a move is waiting on it. */
  claim(sectionId: string, at: DockControl, el: HTMLElement): void;
  dispose(): void;
}

export const DockFocusContext = createContext<DockFocusHandoff | null>(null);

/** How long a move waits for its control before focus goes to the trial. */
const FALLBACK_MS = 100;

/** Whether focus is lost: on the body, as it is once the element holding it is removed. */
const focusLost = (el: Element): boolean => {
  const doc = el.ownerDocument;
  return doc.activeElement === null || doc.activeElement === doc.body;
};

/** A handoff whose fallback is `trial`, the trial's own focusable element. Only focus lost to the body is
 *  pulled: a floating panel that keeps other sections holds focus itself. */
export function createDockFocusHandoff(trial: () => HTMLElement | null): DockFocusHandoff {
  let waiting: { sectionId: string; to: DockControl; timer: ReturnType<typeof setTimeout> } | null =
    null;
  const stop = (): void => {
    if (waiting) clearTimeout(waiting.timer);
    waiting = null;
  };
  return {
    moved(sectionId, to) {
      stop();
      const timer = setTimeout(() => {
        waiting = null;
        const el = trial();
        if (el && focusLost(el)) el.focus();
      }, FALLBACK_MS);
      waiting = { sectionId, to, timer };
    },
    claim(sectionId, at, el) {
      if (waiting?.sectionId !== sectionId || waiting.to !== at || !focusLost(el)) return;
      stop();
      el.focus();
    },
    dispose: stop,
  };
}
