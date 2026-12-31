import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { countPathAnchors, pathDistanceToPoint, pathFromD, pathToAnchors, pointAlongPath } from '@weasel-js/geom';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { LINK_D } from './document';
import { Paths } from './Paths';

afterEach(cleanup);

type At = { x: number; y: number };

/** The box's fill, and a point inside it. */
const BOX = '#9ecae1';
const IN_BOX = { x: 100, y: 100 };
/** The connector as the example opens with it, its two anchors, and the point halfway along it. */
const LINK = pathFromD(LINK_D);
const [FROM, TO] = pathToAnchors(LINK).anchors[0];
const MIDWAY = pointAlongPath(LINK, 0.5)!.point;

/** The canvas pixel under a point given in CSS pixels, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** The example, painted: the view is the home view, so a world point is the same point in CSS pixels. */
async function mount() {
  const view = render(<Paths />);
  const canvas = view.container.querySelector('canvas')!;
  const color = (at: At) => colorAt(canvas, at);
  await expect.poll(() => color(IN_BOX)).toBe(BOX);
  const pointer = (type: string, at: At, mods: PointerEventInit = {}) => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y, ...mods,
    }));
  };
  /** A press let go in place. */
  const click = (at: At, mods?: PointerEventInit) => {
    pointer('pointerdown', at, mods);
    pointer('pointerup', at, mods);
  };
  /** Presses at `from`, moves in steps to `to`, and lets go. */
  const drag = (from: At, to: At) => {
    pointer('pointerdown', from);
    for (let i = 1; i <= 10; i++) {
      pointer('pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
    }
    pointer('pointerup', to);
  };
  /** A row of the readout, or undefined while nothing with a path is selected. */
  const readout = (name: string) => view.queryByRole('status', { name })?.textContent ?? undefined;
  /** The selected path, parsed back from the path data the readout shows. */
  const shown = () => pathFromD(readout('Path data') ?? '');
  const tool = (name: string) => view.getByRole('button', { name });
  return { color, click, drag, readout, shown, tool };
}

/** How far apart two points are. */
const apart = (a: At, b: At) => Math.hypot(a.x - b.x, a.y - b.y);

it('opens the connector on a double-click, bends its segment by a drag, and adds an anchor on an Alt-click', async () => {
  const { color, click, drag, readout, shown } = await mount();
  const closed = color(TO);

  // Two clicks in one place are a double click. The first selects the connector, and the second opens it.
  click(MIDWAY);
  click(MIDWAY);
  await expect.poll(() => readout('Path edit')).toBe('Open, 0 selected');
  expect(readout('Anchors')).toBe('2');
  // The anchors are drawn a frame later: the marker over the connector's end changes the pixel there.
  await expect.poll(() => color(TO)).not.toBe(closed);

  // A drag that starts on the segment bends it: the point pressed goes where the pointer does, and the ends stay.
  const drop = { x: MIDWAY.x, y: MIDWAY.y + 60 };
  expect(pathDistanceToPoint(shown(), drop.x, drop.y)).toBeGreaterThan(20);
  drag(MIDWAY, drop);
  await expect.poll(() => pathDistanceToPoint(shown(), drop.x, drop.y)).toBeLessThan(2);
  const ends = pathToAnchors(shown()).anchors[0];
  expect(ends).toHaveLength(2);
  expect(apart(ends[0], FROM)).toBeLessThan(0.01);
  expect(apart(ends[1], TO)).toBeLessThan(0.01);

  // Alt-click on the segment adds an anchor where the curve already runs, and selects it.
  click(drop, { altKey: true });
  await expect.poll(() => readout('Anchors')).toBe('3');
  await expect.poll(() => readout('Path edit')).toBe('Open, 1 selected');
  expect(pathDistanceToPoint(shown(), drop.x, drop.y)).toBeLessThan(2);
});

it('draws a path with the pen: a click for each anchor, and Enter to finish', async () => {
  const { click, readout, shown, tool } = await mount();
  fireEvent.click(tool('Pen'));
  await expect.poll(() => tool('Pen').getAttribute('aria-current')).toBe('true');
  expect(readout('Anchors')).toBeUndefined();

  // Clicks farther apart than a double click reaches, on empty canvas under the shapes.
  const clicks = [{ x: 60, y: 260 }, { x: 110, y: 300 }, { x: 160, y: 260 }];
  for (const at of clicks) click(at);
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
  window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));

  // The pen selects what it draws, so the readout shows the new path: an anchor where each click landed.
  await expect.poll(() => readout('Anchors')).toBe('3');
  expect(countPathAnchors(shown())).toBe(3);
  pathToAnchors(shown()).anchors[0].forEach((anchor, i) => expect(apart(anchor, clicks[i])).toBeLessThan(0.01));
  expect(readout('Path edit')).toBe('Closed');
});
