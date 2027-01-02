import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent } from '@testing-library/react';
import { blankLeaf } from '@weasel-js/prefs/edit';
import type { PrefLeaf } from '@weasel-js/prefs';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { GhostSurface } from './GhostSurface';

afterEach(cleanup);

const pt = (x: number, buttons = 1) => ({ pointerId: 1, button: 0, buttons, clientX: x, clientY: 5 });

function drawn() {
  const view = renderWithIcons(<GhostSurface leaf={blankLeaf('number') as PrefLeaf} />);
  const handle = view.container.querySelector('[class*="ghostHandle"]')!;
  return { ...view, handle, dragging: () => handle.hasAttribute('data-dragging') };
}

describe('GhostSurface', () => {
  it('picks the sample up past the drag threshold, and sets it down at the release', () => {
    const { handle, dragging } = drawn();
    fireEvent.pointerDown(handle, pt(5));
    fireEvent.pointerMove(document, pt(7));
    expect(dragging()).toBe(false);
    fireEvent.pointerMove(document, pt(40));
    expect(dragging()).toBe(true);
    fireEvent.pointerUp(document, pt(40, 0));
    expect(dragging()).toBe(false);
  });

  it('picks it up from a control the sample draws', () => {
    const { handle, dragging } = drawn();
    fireEvent.pointerDown(handle.querySelector('input')!, pt(5));
    fireEvent.pointerMove(document, pt(40));
    expect(dragging()).toBe(true);
    fireEvent.pointerUp(document, pt(40, 0));
  });

  it('sets it down when it is disabled, and waits for a new press once it is not', () => {
    const { rerender, handle, dragging } = drawn();
    const leaf = blankLeaf('number') as PrefLeaf;
    fireEvent.pointerDown(handle, pt(5));
    fireEvent.pointerMove(document, pt(40));
    expect(dragging()).toBe(true);
    rerender(<GhostSurface leaf={leaf} disabled />);
    expect(dragging()).toBe(false);
    rerender(<GhostSurface leaf={leaf} />);
    fireEvent.pointerMove(document, pt(60));
    expect(dragging()).toBe(false);
    fireEvent.pointerUp(document, pt(60, 0));
    fireEvent.pointerDown(handle, pt(5));
    fireEvent.pointerMove(document, pt(40));
    expect(dragging()).toBe(true);
    fireEvent.pointerUp(document, pt(40, 0));
  });

  it.each<[string, () => void]>([
    ['Escape', () => { fireEvent.keyDown(document.body, { key: 'Escape' }); }],
    ['a window blur', () => { fireEvent.blur(window); }],
    ['a lost pointer', () => { fireEvent.pointerCancel(document, { pointerId: 1 }); }],
  ])('sets it down on %s', (_, interrupt) => {
    const { handle, dragging } = drawn();
    fireEvent.pointerDown(handle, pt(5));
    fireEvent.pointerMove(document, pt(40));
    interrupt();
    fireEvent.pointerMove(document, pt(60));
    expect(dragging()).toBe(false);
  });
});
