import type { ReactElement } from 'react';
import { act, render, type RenderOptions, type RenderResult } from '@testing-library/react';

/**
 * Give a canvas the keyboard the way a user does: by pressing in it. Keys that
 * reach the page go to the canvas last pressed or scrolled, and to none before
 * that, so a test that fires a key at `window` presses first. The press is a
 * middle-button one, released at once, which activates the canvas's input
 * scope and starts no gesture: a middle press only ever drags, and this one
 * never moves, so nothing is picked, dragged, or clicked.
 *
 * `canvas` defaults to the first `<canvas>` in the document.
 */
export function giveKeys(canvas?: Element | null): void {
  const el = canvas ?? document.querySelector('canvas');
  if (!el) throw new Error('giveKeys: no canvas to press in');
  act(() => {
    el.dispatchEvent(new PointerEvent('pointerdown', { button: 1, bubbles: true, composed: true }));
    el.dispatchEvent(new PointerEvent('pointerup', { button: 1, bubbles: true, composed: true }));
  });
}

/** Every canvas under `root`, open shadow roots included; what a closed one holds is out of reach. */
function canvasesIn(root: ParentNode): Element[] {
  return [...root.querySelectorAll('*')].flatMap((el) => [
    ...(el.localName === 'canvas' ? [el] : []),
    ...(el.shadowRoot ? canvasesIn(el.shadowRoot) : []),
  ]);
}

/**
 * `render`, then {@link giveKeys} to the canvas it mounted, if it mounted one:
 * the starting point of a test that goes on to fire keys at `window`. Import
 * it as `render` in a file whose tests all want that.
 */
export function renderWithKeys(ui: ReactElement, options?: RenderOptions): RenderResult {
  // A container or base element may be detached, where a search of the document misses it.
  const roots = [options?.container, options?.baseElement, document].filter((root) => root != null) as ParentNode[];
  const before = new Set(roots.flatMap(canvasesIn));
  const result = render(ui, options);
  const canvas = [result.container, ...roots].flatMap(canvasesIn).find((c) => !before.has(c));
  if (canvas) giveKeys(canvas);
  return result;
}
