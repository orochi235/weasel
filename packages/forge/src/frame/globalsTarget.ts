import type { StoryGlobals } from '../protocol/messages';
import { releaseAll } from './releaseAll';

/** What a setup's `applyGlobals` is handed: the element the globals apply to, and a way to style it alone. */
export interface GlobalsTarget {
  /** A frame document's root, or one story's host in the workshop document. */
  root: HTMLElement;
  /** A selector matching `root` and nothing else, so a rule written under it reaches only this target. */
  scope: string;
  /** Replaces the CSS forge keeps for this target. */
  style: (css: string) => void;
  /** Runs `undo` once forge is done with this target, to take back what `applyGlobals` did to `root` itself. */
  onDispose: (undo: () => void) => void;
}

/**
 * A target over `root`, owning one `<style>` in the document's head; `dispose` removes it and runs each `onDispose`.
 * `onStyled` hears each time that sheet is written or removed, a change to what `root`'s CSS resolves to that nothing
 * under `root` shows: whenever `style` is called, the first time or long after `applyGlobals` returned.
 */
export function createGlobalsTarget(
  root: HTMLElement,
  scope: string,
  onStyled?: () => void,
): GlobalsTarget & { dispose: () => void } {
  const doc = root.ownerDocument;
  let disposed = false;
  let style: HTMLStyleElement | null = null;
  let undos: (() => void)[] = [];
  return {
    root,
    scope,
    style(css) {
      if (disposed) return;
      if (!style) {
        style = doc.createElement('style');
        style.setAttribute('data-fg-globals', scope);
        doc.head.append(style);
      }
      style.textContent = css;
      onStyled?.();
    },
    onDispose(undo) {
      if (disposed) undo();
      else undos.push(undo);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      const sheet = style;
      style = null;
      const releases = undos.reverse();
      undos = [];
      if (sheet) releases.unshift(() => {
        sheet.remove();
        onStyled?.();
      });
      releaseAll(releases, 'Globals disposal failed');
    },
  };
}

export function applyScopedGlobals(
  host: HTMLElement,
  scope: string,
  globals: StoryGlobals,
  apply: ((globals: StoryGlobals, target: GlobalsTarget) => void) | undefined,
  onStyled?: () => void,
): () => void {
  const target = createGlobalsTarget(host, scope, onStyled);
  try {
    apply?.(globals, target);
  } catch (error) {
    target.dispose();
    throw error;
  }
  return target.dispose;
}

export function followFrameGlobals(root: HTMLElement, apply: Parameters<typeof applyScopedGlobals>[3]) {
  let disposeCurrent: (() => void) | undefined;
  const dispose = () => {
    const previous = disposeCurrent;
    disposeCurrent = undefined;
    previous?.();
  };
  return {
    apply(globals: StoryGlobals) {
      dispose();
      disposeCurrent = applyScopedGlobals(root, ':root', globals, apply);
    },
    dispose,
  };
}
