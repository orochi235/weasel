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
  let style: HTMLStyleElement | null = null;
  let undos: (() => void)[] = [];
  return {
    root,
    scope,
    style(css) {
      if (!style) {
        style = doc.createElement('style');
        style.setAttribute('data-fg-globals', scope);
        doc.head.append(style);
      }
      style.textContent = css;
      onStyled?.();
    },
    onDispose(undo) {
      undos.push(undo);
    },
    dispose() {
      if (style) {
        style.remove();
        style = null;
        onStyled?.();
      }
      const ran = undos;
      undos = [];
      const errors: unknown[] = [];
      for (const undo of ran.reverse()) {
        try {
          undo();
        } catch (error) {
          errors.push(error);
        }
      }
      if (errors.length === 1) throw errors[0];
      if (errors.length > 1) throw new AggregateError(errors, 'Globals disposal failed');
    },
  };
}
