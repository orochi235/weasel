import { describe, expect, it } from 'vitest';
import { dropAt, keyTarget, measureDocks, type DockBox } from './dockDrop';
import { tearStep } from './dockTear';
import type { DockBar } from './layout';

const top: DockBox = { id: 'top', edge: 'top', vertical: false, mirrored: false, along: [0, 1000], rows: [{ start: 0, end: 40, from: 0, to: 1000, bars: [{ id: 't1', at: 100, half: 20, end: false }] }] };
const left: DockBox = { id: 'left', edge: 'left', vertical: true, mirrored: false, along: [40, 800], rows: [{ start: 0, end: 40, from: 40, to: 800, bars: [{ id: 'l1', at: 100, half: 20, end: false }] }] };
const bar: DockBar = { id: 'b', label: 'B', docks: ['top', 'left'], vertical: true, render: () => null };

it('gives a shared strip boundary to the strip beginning there', () => {
  const step = tearStep({
    scene: {
      boxes: [],
      empties: [
        { id: 'top', left: 0, top: 0, right: 200, bottom: 24 },
        { id: 'other', left: 0, top: 24, right: 200, bottom: 48 },
      ],
      row: null,
      container: { w: 200, h: 200 },
    },
    hold: { from: { x: 0, y: 0, anchor: null }, size: { w: 100, h: 30 } },
    orientation: 'horizontal',
    floating: false,
    bar: { ...bar, docks: ['top', 'other'] },
    docks: [{ id: 'top', edge: 'top' }, { id: 'other', edge: 'top' }],
    p: { x: 50, y: 24 },
    travel: { x: 0, y: 0 },
  }, { now: false });
  expect(step.drop?.target).toMatchObject({ dock: 'other' });
});

describe('dropAt', () => {
  it('drops into a side dock at its top edge rather than a new row of the top dock above it', () => {
    expect(dropAt([top, left], bar, { x: 20, y: 50 })?.target).toEqual({ dock: 'left', row: 0, index: 0 });
  });

  it('still opens a new top row in the half-row zone past the side docks', () => {
    expect(dropAt([top, left], bar, { x: 500, y: 50 })?.target).toEqual({ dock: 'top', row: 1, index: 0, newRow: true });
  });

  it('uses an explicit reach at both ends of a tall dock', () => {
    const tall = { ...top, rows: [{ ...top.rows[0]!, end: 80 }] };
    for (const y of [-30, 110]) {
      const p = { x: 500, y: y };
      expect(dropAt([tall], bar, p)).not.toBeNull();
      expect(dropAt([tall], bar, p, 24)).toBeNull();
    }
  });

  it('gives a point over a dock row the bar may not enter no drop, even inside another dock’s zone', () => {
    expect(dropAt([top, left], { ...bar, docks: ['top'] }, { x: 20, y: 50 })).toBeNull();
  });

  it('passes over the new-row zone of a dock the bar may not enter to one it may', () => {
    const below = { ...left, rows: [{ ...left.rows[0]!, start: 0, end: 40 }], along: [0, 800] as const };
    expect(dropAt([top, below], { ...bar, docks: ['left'] }, { x: 50, y: 50 })?.target).toEqual({ dock: 'left', row: 1, index: 0, newRow: true });
  });

  it('drops before the only bar of a right-to-left row with the pointer on its right', () => {
    const rtl: DockBox = { ...top, rows: [{ start: 0, end: 40, from: 1000, to: 0, bars: [{ id: 't1', at: 500, half: 20, end: false }] }] };
    expect(dropAt([rtl], bar, { x: 700, y: 20 })?.mark).toEqual({ bar: 't1', side: 'before', rtl: true });
    expect(dropAt([rtl], bar, { x: 300, y: 20 })?.mark).toEqual({ bar: 't1', side: 'after', rtl: true });
  });

  it('places a drop among the bars of the line under the pointer in a wrapped row', () => {
    const lines = [{ start: 0, end: 40 }, { start: 48, end: 88 }];
    const bars = [{ id: 'w1', at: 100, half: 20, end: false, line: 0 }, { id: 'w2', at: 300, half: 20, end: false, line: 0 }, { id: 'w3', at: 100, half: 20, end: false, line: 1 }];
    const wrapped: DockBox = { ...top, rows: [{ start: 0, end: 88, from: 0, to: 1000, bars, lines }] };
    expect(dropAt([wrapped], bar, { x: 200, y: 20 })?.target).toEqual({ dock: 'top', row: 0, index: 1 });
    expect(dropAt([wrapped], bar, { x: 50, y: 60 })?.target).toEqual({ dock: 'top', row: 0, index: 2 });
    expect(dropAt([wrapped], bar, { x: 200, y: 60 })?.target).toEqual({ dock: 'top', row: 0, index: 3 });
  });

  it('marks a gap at a wrap on the line under the pointer', () => {
    const lines = [{ start: 0, end: 40 }, { start: 48, end: 88 }];
    const bars = [{ id: 'w1', at: 100, half: 20, end: false, line: 0 }, { id: 'w2', at: 300, half: 20, end: false, line: 0 }, { id: 'w3', at: 100, half: 20, end: false, line: 1 }];
    const wrapped: DockBox = { ...top, rows: [{ start: 0, end: 88, from: 0, to: 1000, bars, lines }] };
    const onFirst = dropAt([wrapped], bar, { x: 400, y: 20 });
    expect(onFirst?.target).toEqual({ dock: 'top', row: 0, index: 2 });
    expect(onFirst?.mark).toEqual({ bar: 'w2', side: 'after' });
    const onSecond = dropAt([wrapped], bar, { x: 50, y: 60 });
    expect(onSecond?.target).toEqual({ dock: 'top', row: 0, index: 2 });
    expect(onSecond?.mark).toEqual({ bar: 'w3', side: 'before' });
  });

  it.each([1, 2])('marks every wrapped gap beside a bar on its own line with %s start bars', (starts) => {
    const lines = [{ start: 0, end: 40 }, { start: 48, end: 88 }];
    const bars = [100, 300, 700, 900].map((at, i) => ({ id: `w${i}`, at, half: 20, end: i >= starts, line: Math.floor(i / 2) }));
    const wrapped = { ...top, rows: [{ start: 0, end: 88, from: 0, to: 1000, bars, lines }] };
    for (const [line, y, points] of [[0, 20, [50, 200, 450]], [1, 60, [550, 800, 950]]] as const) {
      for (const [gap, x] of points.entries()) {
        const drop = dropAt([wrapped], bar, { x, y });
        expect(drop?.target).toMatchObject({ index: line * 2 + gap });
        expect(bars.filter((b) => b.line === line).map((b) => b.id)).toContain(drop?.mark && 'bar' in drop.mark && drop.mark.bar);
      }
    }
    if (starts === 2) {
      expect(dropAt([wrapped], bar, { x: 50, y: 60 })?.mark).toEqual({ bar: 'w2', side: 'before' });
      expect(dropAt([wrapped], bar, { x: 900, y: 20 })?.mark).toEqual({ bar: 'w1', side: 'after' });
    }
  });

  it('drops across the columns of a right-to-left left dock, which run from the right', () => {
    const root = document.createElement('div');
    root.setAttribute('data-toolbar-dock', '');
    root.innerHTML = '<div data-dock="left" style="direction: rtl"><div data-dock-row="0"><div data-dock-bar="l1">x</div></div><div data-dock-row="1"><div data-dock-bar="l2">x</div></div></div>';
    const rect = (left: number, right: number) => ({ left, right, top: 0, bottom: 800, x: left, y: 0, width: right - left, height: 800, toJSON: () => {} }) as DOMRect;
    const [col0, col1] = root.querySelectorAll<HTMLElement>('[data-dock-row]');
    root.querySelector<HTMLElement>('[data-dock]')!.getBoundingClientRect = () => rect(0, 80);
    col0!.getBoundingClientRect = () => rect(40, 80);
    col1!.getBoundingClientRect = () => rect(0, 40);
    document.body.append(root);
    const boxes = measureDocks(root, [{ id: 'left', edge: 'left' }], (el) => el.getBoundingClientRect());
    root.remove();
    expect(dropAt(boxes, bar, { x: 60, y: 400 })?.target).toMatchObject({ dock: 'left', row: 0 });
    expect(dropAt(boxes, bar, { x: 20, y: 400 })?.target).toMatchObject({ dock: 'left', row: 1 });
    expect(dropAt(boxes, bar, { x: 90, y: 400 })?.target).toEqual({ dock: 'left', row: 0, index: 0, newRow: true });
  });

  it('finds the wrap line of an RTL column in an LTR side dock', () => {
    const root = document.createElement('div');
    root.setAttribute('data-toolbar-dock', '');
    root.innerHTML = '<div data-dock="left" style="direction:ltr"><div data-dock-row="0" style="direction:rtl"><div data-dock-bar="l1">x</div><div data-dock-bar="l2">x</div><div data-dock-bar="l3">x</div></div></div>';
    const [dock, row, first, second, wrapped] = root.querySelectorAll('[data-dock], [data-dock-row], [data-dock-bar]');
    dock!.getBoundingClientRect = row!.getBoundingClientRect = () => new DOMRect(0, 0, 80, 80);
    first!.getBoundingClientRect = () => new DOMRect(40, 0, 40, 40);
    second!.getBoundingClientRect = () => new DOMRect(40, 40, 40, 40);
    wrapped!.getBoundingClientRect = () => new DOMRect(0, 0, 40, 40);
    const boxes = measureDocks(root, [{ id: 'left', edge: 'left' }], (el) => el.getBoundingClientRect());
    expect(dropAt(boxes, bar, { x: 20, y: 10 })?.target).toMatchObject({ index: 2 });
  });

  it('sends a bar to the column drawn on its left with Alt+Left in a right-to-left side dock', () => {
    const layout = { docks: { left: [['l1'], ['b']] }, floating: {} };
    const specs = [{ id: 'left', edge: 'left' as const }];
    expect(keyTarget(layout, specs, bar, 'ArrowLeft', true)).toBeNull();
    expect(keyTarget(layout, specs, bar, 'ArrowRight', true)).toMatchObject({ dock: 'left', row: 0 });
  });
});
