import { act, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { SceneCanvasApi } from '@weasel-js/core';
import { FrameReadout } from './FrameReadout';

/** An idle canvas: it paints only when asked to, and each paint records three nodes. */
function idleCanvas() {
  const readers = new Set<() => void>();
  let asked = false;
  const canvas = {
    subscribeFrame: (read: () => void) => {
      readers.add(read);
      return () => readers.delete(read);
    },
    requestRedraw: () => { asked = true; },
    getDebug: () => ({ snapshot: () => ({ origins: [1, 2, 3] }) }),
  } as unknown as SceneCanvasApi;
  const frame = () => act(() => {
    if (!asked) return;
    asked = false;
    for (const read of readers) read();
  });
  return { canvas, frame };
}

it('counts a frame of an idle canvas each time it is turned on', () => {
  const { canvas, frame } = idleCanvas();
  for (let time = 0; time < 2; time++) {
    const view = render(<FrameReadout canvas={canvas} total={10} />);
    expect(screen.getByLabelText('Frame readout').textContent).toBe('Waiting for a frame');
    frame();
    expect(screen.getByLabelText('Frame readout').textContent).toBe('Painted 3 of 10 nodes');
    view.unmount();
  }
});

it('waits for a frame again once its canvas detaches, or is replaced by one that has not painted', () => {
  const first = idleCanvas();
  const view = render(<FrameReadout canvas={first.canvas} total={10} />);
  first.frame();
  const text = () => screen.getByLabelText('Frame readout').textContent;
  expect(text()).toBe('Painted 3 of 10 nodes');
  view.rerender(<FrameReadout canvas={null} total={10} />);
  expect(text()).toBe('Waiting for a frame');
  view.rerender(<FrameReadout canvas={first.canvas} total={10} />);
  first.frame();
  expect(text()).toBe('Painted 3 of 10 nodes');
  const second = idleCanvas();
  view.rerender(<FrameReadout canvas={second.canvas} total={10} />);
  expect(text()).toBe('Waiting for a frame');
  second.frame();
  expect(text()).toBe('Painted 3 of 10 nodes');
});
