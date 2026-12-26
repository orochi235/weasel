import '@weasel-js/theme/tokens.css';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState, type CSSProperties } from 'react';
import { afterEach, expect, it } from 'vitest';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { useSplit, type PaneRange } from './split';

afterEach(cleanup);

const RANGE: PaneRange = { value: 200, min: 100, max: 400 };

/** A row of a sized pane, the seam, and a pane taking the rest, in a frame whose width the test sets. */
function Row({ held }: { held: boolean }) {
  const [settled, settle] = useState(RANGE.value);
  const { row, width, seam } = useSplit(RANGE, 'leading', held ? { settled, settle } : undefined);
  return (
    <div ref={row} style={{ display: 'flex', height: 40 }}>
      <div data-testid="pane" style={{ width, flexShrink: 0 } as CSSProperties} />
      <ResizeHandle {...seam} aria-label="Resize" />
      <div style={{ flex: 1, minWidth: 0 }} />
    </div>
  );
}

/** The row in a frame `frame` pixels wide, and ways to resize the frame and work the seam. */
function mount(held: boolean) {
  const app = render(<div data-testid="frame" style={{ width: 800 }}><Row held={held} /></div>);
  const frame = app.getByTestId('frame');
  const handle = () => app.getByRole('separator', { name: 'Resize' });
  const width = () => Number(handle().getAttribute('aria-valuenow'));
  const resize = (px: number) => act(() => { frame.style.width = `${px}px`; });
  const press = (x: number) => fireEvent.pointerDown(handle(), { button: 0, buttons: 1, pointerId: 1, clientX: x });
  const move = (x: number) => fireEvent.pointerMove(handle(), { buttons: 1, pointerId: 1, clientX: x });
  const release = (x: number) => fireEvent.pointerUp(handle(), { button: 0, pointerId: 1, clientX: x });
  return { handle, width, resize, press, move, release };
}

it.each([['its own', false], ['an owner\'s', true]])(
  'gives the settled width back to a wider frame after a narrow frame and a canceled drag, holding %s width',
  async (_, held) => {
    const app = mount(held);
    // A wide drag settles 360.
    app.press(500);
    app.move(660);
    app.release(660);
    await expect.poll(app.width).toBe(360);

    // A frame too narrow for it clamps what is drawn: 300 wide leaves the other pane its 100, past the 4-pixel seam.
    app.resize(300);
    await expect.poll(app.width).toBe(196);

    // A drag that moves and is given up with Escape, and a press let go where it began, keep nothing.
    app.press(500);
    app.move(470);
    await expect.poll(app.width).toBe(166);
    fireEvent.keyDown(app.handle(), { key: 'Escape' });
    await expect.poll(app.width).toBe(196);
    app.press(500);
    app.release(500);
    await expect.poll(app.width).toBe(196);

    // Widened again, the frame draws the width last settled on.
    app.resize(800);
    await expect.poll(app.width).toBe(360);
  },
);

it('leaves the far pane its least width with the seam at End', async () => {
  const app = mount(false);
  // 304 wide less the 4-pixel seam leaves 300: the far pane keeps its 100, so the sized one gets 200.
  app.resize(304);
  fireEvent.keyDown(app.handle(), { key: 'End' });
  await expect.poll(app.width).toBe(200);
  const far = app.handle().nextElementSibling as HTMLElement;
  expect(far.getBoundingClientRect().width).toBe(100);
});
