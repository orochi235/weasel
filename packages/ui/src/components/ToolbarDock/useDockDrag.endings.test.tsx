/** Every way a drag of a dock's bar ends other than the release that drops it. */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { ToolbarDock } from './ToolbarDock';
import type { ToolbarLayout } from './layout';
import { bars, docks, handle, installDockGeometry, press, pt, release, setup, start } from './testing/dockHarness';

installDockGeometry();

const marks = () => document.querySelectorAll('[data-dock-dragging], [data-dock-drop]').length;

describe('a bar drag that is interrupted', () => {
  it.each<[string, () => void]>([
    ['Escape', () => { fireEvent.keyDown(document.body, { key: 'Escape' }); }],
    ['a window blur', () => { fireEvent.blur(window); }],
    ['a lost pointer', () => { fireEvent.pointerCancel(document, { pointerId: 1 }); }],
    ['a new press of the same pointer', () => { fireEvent.pointerDown(document.body, pt(0, 0)); }],
  ])('by %s puts the bar back, and its release moves nothing', (_, interrupt) => {
    const onChange = setup(start([['file', 'view', 'shape']]));
    press(handle('File'), [50, 15], [[60, 15], [260, 15]]);
    expect(marks()).toBeGreaterThan(0);
    interrupt();
    expect(marks()).toBe(0);
    fireEvent.pointerMove(document, pt(250, 15));
    release([250, 15]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('by its bar being taken away, or the whole dock, moves nothing', () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    const layout = start([['file', 'view', 'shape']]);
    const dock = (offered: typeof bars) => <ToolbarDock docks={docks} bars={offered} layout={layout} movable onLayoutChange={onChange} />;
    const { rerender, unmount } = render(dock(bars));
    press(handle('File'), [50, 15], [[60, 15], [260, 15]]);
    rerender(dock(bars.slice(1)));
    expect(marks()).toBe(0);
    release([260, 15]);
    rerender(dock(bars));
    press(handle('File'), [50, 15], [[60, 15], [260, 15]]);
    unmount();
    release([260, 15]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('leaves Escape to the page once it is over', () => {
    setup(start([['file', 'view', 'shape']]));
    press(handle('File'), [50, 15], [[60, 15]]);
    release([60, 15]);
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(true);
  });
});

describe('a bar drag and the presses around it', () => {
  it('belongs to the finger that began it', () => {
    const onChange = setup(start([['file', 'view', 'shape']]));
    press(handle('File'), [50, 15], [[60, 15], [160, 15]]);
    fireEvent.pointerDown(handle('Shape'), { ...pt(250, 15), pointerId: 2 });
    fireEvent.pointerMove(document, { ...pt(20, 15), pointerId: 2 });
    fireEvent.pointerUp(document, { ...pt(20, 15), pointerId: 2, buttons: 0 });
    expect(onChange).not.toHaveBeenCalled();
    release([160, 15]);
    expect(onChange.mock.calls.map(([l]) => l.docks.top)).toEqual([[['view', 'file', 'shape']]]);
  });

  it('swallows the click its release makes, and lets through the click of a press short of the threshold', () => {
    const onChange = setup(start([['file', 'view', 'shape']]));
    const click = vi.fn();
    handle('File').addEventListener('click', click);
    press(handle('File'), [50, 15], [[52, 15]]);
    release([52, 15]);
    fireEvent(handle('File'), new PointerEvent('click', { bubbles: true, cancelable: true, pointerId: 1, detail: 1 }));
    expect(click).toHaveBeenCalledTimes(1);
    press(handle('File'), [50, 15], [[60, 15]]);
    fireEvent.pointerDown(handle('View'), { ...pt(150, 15), pointerId: 2 });
    release([60, 15]);
    fireEvent.pointerUp(handle('View'), { ...pt(150, 15), pointerId: 2, buttons: 0 });
    expect(fireEvent(handle('View'), new PointerEvent('click', { bubbles: true, cancelable: true, pointerId: 2, detail: 1 }))).toBe(true);
    fireEvent(handle('File'), new PointerEvent('click', { bubbles: true, cancelable: true, pointerId: 1, detail: 1 }));
    expect(click).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('never starts from a release the page did not see, wherever the pointer comes back', () => {
    const onChange = setup(start([['file', 'view', 'shape']]));
    press(handle('File'), [50, 15], []);
    fireEvent.pointerMove(document, { ...pt(260, 15), buttons: 0 });
    expect(marks()).toBe(0);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('drops a release the page missed where the last move was, not where the pointer came back', () => {
    const onChange = setup(start([['file', 'view']], [], [['shape']]));
    press(handle('File'), [50, 15], [[60, 15], [160, 15]]);
    fireEvent.pointerMove(document, { ...pt(50, 585), buttons: 0 });
    expect(onChange.mock.calls.map(([l]) => l.docks)).toEqual([{ top: [['view', 'file']], left: [], bottom: [['shape']] }]);
  });

  it('starts from the primary button alone', () => {
    setup(start([['file', 'view', 'shape']]));
    fireEvent.pointerDown(handle('File'), { ...pt(50, 15), button: 2, buttons: 2 });
    fireEvent.pointerMove(document, { ...pt(160, 15), buttons: 2 });
    expect(marks()).toBe(0);
  });
});
