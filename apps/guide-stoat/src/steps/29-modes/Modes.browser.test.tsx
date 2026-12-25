import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { boundsOfPath, pathFromD, pointAlongPath } from '@weasel-js/core';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { INITIAL, LINK_D } from './document';
import { Modes } from './Modes';
import { PORT_FILL } from './ports';

// A pointer event lands on the canvas only where the canvas is inside the viewport.
beforeAll(async () => {
  await page.viewport(1200, 900);
});
afterEach(cleanup);

type At = { x: number; y: number };

/** The box and the ellipse as the example opens with them: each one's pose is its path's bounds. */
const [START, END] = INITIAL.map((node) => node.pose);
/** The box's fill, and its middle. */
const BOX = '#9ecae1';
const IN_BOX = { x: START.x + START.width / 2, y: START.y + START.height / 2 };
/** The ports the test joins: the middle of a side of each shape's box. */
const BOX_TOP = { x: START.x + START.width / 2, y: START.y };
const BOX_BOTTOM = { x: START.x + START.width / 2, y: START.y + START.height };
const END_TOP = { x: END.x + END.width / 2, y: END.y };
const END_RIGHT = { x: END.x + END.width, y: END.y + END.height / 2 };
/** The connector's curve, the point halfway along it, and its box. */
const LINK = pathFromD(LINK_D);
const MIDWAY = pointAlongPath(LINK, 0.5)!.point;
const LINK_BOX = boundsOfPath(LINK);
/** Inside the resize handle on the connector's top-right corner, and a point level with it that nothing covers. */
const HANDLE = { x: LINK_BOX.x + LINK_BOX.width + 1, y: LINK_BOX.y - 1 };
const BARE = { x: HANDLE.x + 70, y: HANDLE.y };

/** The canvas pixel under a point given in CSS pixels, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** The example, painted: the view is the home view, so a world point is the same point in CSS pixels. */
async function mount() {
  const view = render(<Modes />);
  const canvas = view.container.querySelector('canvas')!;
  canvas.scrollIntoView({ block: 'center' });
  const color = (at: At) => colorAt(canvas, at);
  await expect.poll(() => color(IN_BOX)).toBe(BOX);
  const pointer = (type: string, at: At) => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
    }));
  };
  /** A press let go in place. */
  const click = (at: At) => {
    pointer('pointerdown', at);
    pointer('pointerup', at);
  };
  /** Presses at `from`, moves in steps to `to`, and lets go. */
  const drag = (from: At, to: At) => {
    pointer('pointerdown', from);
    for (let i = 1; i <= 10; i++) {
      pointer('pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
    }
    pointer('pointerup', to);
  };
  /** A button by its name, on the toolbar or the palette. A history row can share a name with one; skip those. */
  const button = (name: string) => {
    const found = view.queryAllByRole('button', { name }).filter((b) => !b.closest('[aria-label="History"]'));
    expect(found).toHaveLength(1);
    return found[0] as HTMLButtonElement;
  };
  /** Whether a button refuses a press: the kit disables one with no reason to give, and marks one that has a reason
   *  `aria-disabled`, as the palette marks a tool the mode bars. */
  const barred = (name: string) => button(name).disabled || button(name).getAttribute('aria-disabled') === 'true';
  /** Clicks a toolbar button once the action behind it is enabled. */
  const press = async (name: string) => {
    await expect.poll(() => barred(name)).toBe(false);
    fireEvent.click(button(name));
  };
  /** Whether the palette marks a tool as the one in use. */
  const current = (name: string) => button(name).getAttribute('aria-current') === 'true';
  /** A cell of the status strip. */
  const status = (name: string) => view.getByRole('status', { name }).textContent;
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.getAllByRole('option').map((option) => option.textContent);
  /** Whether every history row, or none, refuses a pick. */
  const historyHeld = () => {
    const held = new Set(history.getAllByRole('option').map((option) => option.getAttribute('aria-disabled') === 'true'));
    expect(held.size).toBe(1);
    return held.has(true);
  };
  const jump = (name: string) => fireEvent.click(history.getByRole('option', { name }));
  return { color, click, drag, press, current, barred, status, entries, historyHeld, jump, canvas, view };
}

it('opens a path into path edit, where the palette bars the select tool and the resize handles give way', async () => {
  const { color, click, press, current, barred, status, entries } = await mount();
  expect(status('Mode')).toBe('Normal');
  // The example's normal mode bars the app's tag, so the connector tool is barred, and the hand never is.
  await expect.poll(() => barred('Connector')).toBe(true);
  expect(barred('Anchors')).toBe(true);
  expect(barred('Hand')).toBe(false);
  expect(current('Select')).toBe(true);

  // Selected in normal mode, the connector gets resize handles: one covers its box's corner.
  click(MIDWAY);
  await expect.poll(() => color(HANDLE)).not.toBe(color(BARE));
  const handle = color(HANDLE);

  // Two clicks in one place are a double click, which opens the path: the machine is in path edit on it.
  click(MIDWAY);
  click(MIDWAY);
  await expect.poll(() => status('Mode')).toBe('Path Edit');
  expect(status('Allows')).toBe('anchors.edit, *.navigate');
  // The mode starts on its own tool, and bars every tool that does something it does not allow.
  await expect.poll(() => current('Anchors')).toBe(true);
  expect(barred('Select')).toBe(true);
  expect(barred('Pen')).toBe(true);
  expect(barred('Connector')).toBe(true);
  // Path edit scopes to the open path, so the box is dimmed, and the handles need a tag the mode does not allow.
  await expect.poll(() => color(IN_BOX)).not.toBe(BOX);
  await expect.poll(() => color(HANDLE)).not.toBe(handle);
  expect(color(HANDLE)).toBe(color(BARE));

  // Left with nothing edited, the mode leaves no entry, the tool active at entry comes back, and so do the handles.
  await press('Exit Path Edit');
  await expect.poll(() => status('Mode')).toBe('Normal');
  await expect.poll(() => current('Select')).toBe(true);
  await expect.poll(() => color(IN_BOX)).toBe(BOX);
  await expect.poll(() => color(HANDLE)).toBe(handle);
  expect(entries()).toEqual(['Earliest retained state']);
});

it('dims what has no ports in connect mode, and lands a session of two connectors as one undo entry', async () => {
  const { color, drag, press, current, barred, status, entries } = await mount();
  const lit = color(MIDWAY);
  expect(status('Connectors')).toBe('1');

  await press('Enter Connect');
  await expect.poll(() => status('Mode')).toBe('Connect');
  expect(status('Allows')).toBe('stoat:link.create, *.navigate');
  await expect.poll(() => current('Connector')).toBe(true);
  expect(barred('Select')).toBe(true);
  expect(barred('Pen')).toBe(true);
  expect(barred('Hand')).toBe(false);
  // The mode's decoration draws a port on the middle of each side of a shape; the shapes stay lit, and the
  // connector, which has no ports, is dimmed.
  await expect.poll(() => color(BOX_BOTTOM)).toBe(PORT_FILL);
  await expect.poll(() => color(MIDWAY)).not.toBe(lit);
  expect(color(IN_BOX)).toBe(BOX);

  // Each drag from a port to a port of the other shape adds a connector. The edits go to the mode's journal, so
  // the undo stack does not grow while the mode is open.
  drag(BOX_BOTTOM, END_TOP);
  await expect.poll(() => status('Connectors')).toBe('2');
  drag(BOX_TOP, END_RIGHT);
  await expect.poll(() => status('Connectors')).toBe('3');
  expect(entries()).toEqual(['Earliest retained state']);

  // Committing lands the session as one entry, named for the mode, and one undo takes both connectors back.
  await press('Commit Connect');
  await expect.poll(() => status('Mode')).toBe('Normal');
  await expect.poll(entries).toEqual(['Earliest retained state', 'Connect']);
  expect(status('Connectors')).toBe('3');
  await expect.poll(() => current('Select')).toBe(true);
  await press('Undo');
  await expect.poll(() => status('Connectors')).toBe('1');
});

it('cancels connect mode, which leaves the document and the history as they were', async () => {
  const { drag, press, current, status, entries } = await mount();
  await press('Enter Connect');
  await expect.poll(() => current('Connector')).toBe(true);
  drag(BOX_BOTTOM, END_TOP);
  await expect.poll(() => status('Connectors')).toBe('2');
  // A drag that ends off every port writes nothing.
  drag(BOX_TOP, { x: BOX_TOP.x + 120, y: BOX_TOP.y - 30 });

  await press('Cancel Connect');
  await expect.poll(() => status('Mode')).toBe('Normal');
  await expect.poll(() => status('Connectors')).toBe('1');
  expect(entries()).toEqual(['Earliest retained state']);
});

it('disables the history rows while a mode is open, and enables them after a commit and a cancel', async () => {
  const { drag, press, current, status, entries, historyHeld, jump } = await mount();
  expect(historyHeld()).toBe(false);
  await press('Enter Connect');
  await expect.poll(() => current('Connector')).toBe(true);
  expect(historyHeld()).toBe(true);
  drag(BOX_BOTTOM, END_TOP);
  await expect.poll(() => status('Connectors')).toBe('2');
  await press('Commit Connect');
  await expect.poll(entries).toEqual(['Earliest retained state', 'Connect']);
  await expect.poll(historyHeld).toBe(false);

  await press('Enter Connect');
  await expect.poll(historyHeld).toBe(true);
  jump('Earliest retained state');
  expect(status('Connectors')).toBe('2');
  await press('Cancel Connect');
  await expect.poll(historyHeld).toBe(false);
  jump('Earliest retained state');
  await expect.poll(() => status('Connectors')).toBe('1');
});

it('keeps the history list in reach in a short frame', async () => {
  const view = render(<div style={{ width: 832, height: 300, overflow: 'auto' }}><Modes /></div>);
  const frame = view.container.firstElementChild as HTMLElement;
  const list = view.container.querySelector<HTMLElement>('.modes-history')!;
  await expect.poll(() => list.clientHeight).toBeGreaterThanOrEqual(96);
  frame.scrollTop = frame.scrollHeight;
  // Scrolled to its end, the frame can stop a fraction of a pixel short.
  expect(list.getBoundingClientRect().bottom).toBeLessThan(frame.getBoundingClientRect().bottom + 1);
});

it('counts neither an open path nor a group as a connector', async () => {
  const { click, press, current, status, entries, canvas, view } = await mount();
  fireEvent.click(view.getByRole('button', { name: 'Pen' }));
  await expect.poll(() => current('Pen')).toBe(true);
  click({ x: 230, y: 30 });
  // Far enough from the first press, in place and in time, not to read as a double click.
  click({ x: 330, y: 60 });
  canvas.focus();
  fireEvent.keyDown(canvas, { key: 'Enter' });
  await expect.poll(() => entries().length).toBe(2);
  expect(status('Connectors')).toBe('1');

  fireEvent.click(view.getByRole('button', { name: 'Select' }));
  await expect.poll(() => current('Select')).toBe(true);
  canvas.focus();
  const mod = /Mac/.test(navigator.platform) ? { metaKey: true } : { ctrlKey: true };
  fireEvent.keyDown(canvas, { key: 'a', code: 'KeyA', ...mod });
  fireEvent.keyDown(canvas, { key: 'g', code: 'KeyG', ...mod });
  await expect.poll(() => entries().at(-1)).toMatch(/^Group/);
  expect(status('Connectors')).toBe('1');
  await press('Undo');
  expect(status('Connectors')).toBe('1');
});
