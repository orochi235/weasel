import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Lab } from '@weasel-js/labkit';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { routeInstrument as pagesRoute } from '../34-lab-pages/routeInstrument';
import { ROUTE_BOXES } from './config';
import { routeInstrument } from './routeInstrument';

// jsdom has neither, and the lab mounts a trial only once its pane has measured some room.
beforeEach(() => {
  vi.stubGlobal('Path2D', class {});
  vi.stubGlobal('ResizeObserver', class {
    constructor(private readonly heard: ResizeObserverCallback) {}
    observe(target: Element) {
      this.heard([{ target, contentRect: { width: 1024, height: 768 } } as ResizeObserverEntry], this);
    }
    unobserve() {}
    disconnect() {}
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const handle = (name: 'first' | 'second') => screen.getByRole('button', { name: `Move the ${name} box` });
/** Where the two handles sit. The trial opens at zoom 1 with no pan, so these are world units. */
const at = () => (['first', 'second'] as const).map((name) => {
  const { style } = handle(name);
  return [style.getPropertyValue('--routing-x'), style.getPropertyValue('--routing-y')].map(parseFloat);
});
const OPENING = [ROUTE_BOXES.from, ROUTE_BOXES.to].map((b) => [b.x, b.y]);
const [[fx, fy], [tx, ty]] = OPENING;

const press = (name: 'first' | 'second', pointerId = 1) =>
  fireEvent.pointerDown(handle(name), { clientX: 0, clientY: 0, pointerId, button: 0, isPrimary: pointerId === 1 });
const move = (x: number, y: number, pointerId = 1) =>
  fireEvent.pointerMove(document, { clientX: x, clientY: y, pointerId, buttons: 1 });
const release = (x: number, y: number, pointerId = 1) =>
  fireEvent.pointerUp(document, { clientX: x, clientY: y, pointerId, button: 0 });
const cancel = (pointerId = 1) => fireEvent.pointerCancel(document, { pointerId });
const undo = () => screen.getByRole('button', { name: 'Undo' });
const restyle = () => fireEvent.click(screen.getByRole('radio', { name: 'Straight' }));
/** Ways a drag can end: let go somewhere new, or canceled. */
const ENDINGS: [string, (pointerId?: number) => void][] = [
  ['a release', (pointerId = 1) => release(60, 40, pointerId)],
  ['a cancel', (pointerId = 1) => cancel(pointerId)],
];

describe.each([['step 33', routeInstrument], ['step 34', pagesRoute]])('%s', (_name, instrument) => {
  const mount = () => renderSettled(<Lab instruments={[instrument]} />, { wrapper: withIcons });

  it('drags a box as one undo step, and puts it back on a cancel with none', async () => {
    await mount();
    press('first');
    move(5, 5);
    cancel();
    expect(at()).toEqual(OPENING);
    expect(undo()).toBeDisabled();
    press('first');
    move(5, 5);
    move(20, 10);
    release(30, 10);
    expect(at()).toEqual([[fx + 30, fy + 10], [tx, ty]]);
    fireEvent.click(undo());
    expect(at()).toEqual(OPENING);
    expect(undo()).toBeDisabled();
  });

  it('moves both boxes under two pointers, as one undo step', async () => {
    await mount();
    press('first', 1);
    press('second', 2);
    move(10, 0, 1);
    move(0, 20, 2);
    release(30, 0, 1);
    move(0, 30, 2);
    release(0, 40, 2);
    expect(at()).toEqual([[fx + 30, fy], [tx, ty + 40]]);
    fireEvent.click(undo());
    expect(at()).toEqual(OPENING);
    expect(undo()).toBeDisabled();
  });

  it('puts back only the box whose drag is canceled after the other box is let go', async () => {
    await mount();
    press('first', 1);
    press('second', 2);
    move(0, 20, 2);
    move(10, 0, 1);
    release(30, 0, 1);
    cancel(2);
    expect(at()).toEqual([[fx + 30, fy], [tx, ty]]);
    fireEvent.click(undo());
    expect(at()).toEqual(OPENING);
    expect(undo()).toBeDisabled();
  });

  it.each(ENDINGS)('ends a drag at an undo, so neither a move nor %s writes again', async (_how, finish) => {
    await mount();
    press('first');
    move(10, 0);
    fireEvent.click(undo());
    expect(at()).toEqual(OPENING);
    move(20, 0);
    expect(at()).toEqual(OPENING);
    finish();
    expect(at()).toEqual(OPENING);
    expect(undo()).toBeDisabled();
    // The next press starts clean, and an arrow key works again.
    fireEvent.keyDown(handle('second'), { key: 'ArrowRight' });
    expect(at()).toEqual([[fx, fy], [tx + 10, ty]]);
  });

  it.each(ENDINGS)('ends a drag at a settings write, which leaves the box where it was, through %s', async (_how, finish) => {
    await mount();
    press('first');
    move(10, 0);
    restyle();
    move(20, 0);
    expect(at()).toEqual([[fx + 10, fy], [tx, ty]]);
    finish();
    expect(at()).toEqual([[fx + 10, fy], [tx, ty]]);
    fireEvent.click(undo());
    expect(screen.getByRole('radio', { name: 'Elbow' })).toBeChecked();
    expect(at()).toEqual([[fx + 10, fy], [tx, ty]]);
    fireEvent.click(undo());
    expect(at()).toEqual(OPENING);
    expect(undo()).toBeDisabled();
  });

  it.each(ENDINGS)('ends both drags at an undo, through %s', async (_how, finish) => {
    await mount();
    press('first', 1);
    press('second', 2);
    move(10, 0, 1);
    move(0, 20, 2);
    fireEvent.click(undo());
    expect(at()).toEqual(OPENING);
    move(30, 0, 1);
    move(0, 30, 2);
    finish(1);
    finish(2);
    expect(at()).toEqual(OPENING);
    expect(undo()).toBeDisabled();
  });

  it.each(ENDINGS)('ends both drags at a settings write, through %s', async (_how, finish) => {
    await mount();
    press('first', 1);
    press('second', 2);
    move(10, 0, 1);
    move(0, 20, 2);
    restyle();
    move(30, 0, 1);
    move(0, 30, 2);
    finish(1);
    finish(2);
    expect(at()).toEqual([[fx + 10, fy], [tx, ty + 20]]);
    fireEvent.click(undo());
    expect(at()).toEqual([[fx + 10, fy], [tx, ty + 20]]);
    fireEvent.click(undo());
    expect(at()).toEqual(OPENING);
    expect(undo()).toBeDisabled();
  });

  it('focuses a box that is clicked, so an arrow key nudges it', async () => {
    await mount();
    press('second');
    release(0, 0);
    expect(handle('second')).toHaveFocus();
    expect(undo()).toBeDisabled();
    fireEvent.keyDown(handle('second'), { key: 'ArrowRight' });
    expect(at()).toEqual([[fx, fy], [tx + 10, ty]]);
  });

  it.each(['first', 'second'] as const)('leaves an arrow key on the %s box to a drag of the first', async (name) => {
    await mount();
    press('first');
    move(10, 0);
    expect(fireEvent.keyDown(handle(name), { key: 'ArrowDown' })).toBe(false);
    expect(at()).toEqual([[fx + 10, fy], [tx, ty]]);
    release(20, 0);
    expect(at()).toEqual([[fx + 20, fy], [tx, ty]]);
    fireEvent.click(undo());
    expect(at()).toEqual(OPENING);
    expect(undo()).toBeDisabled();
  });

  it('has no handles while the boxes are hidden, and cancels a drag they are hidden in', async () => {
    await mount();
    press('first');
    move(10, 0);
    const show = screen.getByRole('checkbox', { name: 'Show Boxes' });
    fireEvent.click(show);
    expect(screen.queryByRole('button', { name: /^Move the/ })).toBeNull();
    release(20, 0);
    fireEvent.click(show);
    expect(at()).toEqual(OPENING);
    expect(undo()).toBeDisabled();
  });

  it('quotes a lever again when it is unpinned at the value the route had chosen', async () => {
    await mount();
    const row = () => screen.getByRole('button', { name: 'Pin Stub' });
    const stub = () => screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Stub' });
    expect(stub().value).toBe('75');
    fireEvent.click(row());
    expect(row().getAttribute('aria-pressed')).toBe('true');
    await act(async () => { fireEvent.click(row()); });
    expect(row().getAttribute('aria-pressed')).toBe('false');
    expect(stub().value).toBe('75');
  });

  it('quotes, pins, and takes back a stub longer than the opening boxes leave room for', async () => {
    await mount();
    press('second');
    release(400, 0);
    const pinned = () => screen.getByRole('button', { name: 'Pin Stub' });
    const stub = () => screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Stub' });
    const type = (text: string) => {
      fireEvent.change(stub(), { target: { value: text } });
      fireEvent.keyDown(stub(), { key: 'Enter' });
    };
    expect(stub().value).toBe('275');
    fireEvent.click(pinned());
    expect(stub().value).toBe('275');
    type('100');
    expect(stub().value).toBe('100');
    type('275');
    expect(stub().value).toBe('275');
    expect(pinned().getAttribute('aria-pressed')).toBe('true');
  });
});
