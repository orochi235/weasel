import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import type { PrefOrder } from '@weasel-js/prefs';
import { Bar, type BarOrientation } from '../../Bar';
import { barNodeChildren, type BarNode } from '../../PrefsBar';
import { ToolbarDock } from '../ToolbarDock';
import { ownElements, rowSlots } from '../dockDrop';
import { isDrawn } from '../dockVisibility';
import type { DockBar, DockSpec, ToolbarLayout } from '../layout';

const WIDTH = 800;
const HEIGHT = 600;
const ROW = 30;
const BAR = 100;
const STRIP = 24;
const EMPTY = { x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => {} } as DOMRect;

/** How far the drawn docks have scrolled from where the geometry above puts them. */
export const scroll = { x: 0, y: 0 };

const rect = (left: number, top: number, right: number, bottom: number) => {
  const [l, t, r, b] = [left - scroll.x, top - scroll.y, right - scroll.x, bottom - scroll.y];
  return { x: l, y: t, left: l, top: t, right: r, bottom: b, width: r - l, height: b - t, toJSON: () => {} } as DOMRect;
};

const visibleSlots = (row: HTMLElement) => rowSlots(row).filter(isDrawn);
const visibleRows = (edge: Element) =>
  Array.from(edge.querySelectorAll<HTMLElement>(':scope > [data-dock] > [data-dock-row]')).filter((row) => visibleSlots(row).length > 0);
const px = (el: HTMLElement, name: string) => parseFloat(el.style.getPropertyValue(name)) || 0;

export function dockGeometry(root: HTMLElement): Map<Element, DOMRect> {
  const boxes = new Map<Element, DOMRect>([[root, rect(0, 0, WIDTH, HEIGHT)]]);
  const edges = ownElements(root, '[data-dock-edge]:not([data-dock-empty])');
  const rows = (edge: string) => {
    const el = edges.find((item) => item.getAttribute('data-dock-edge') === edge);
    return el ? visibleRows(el) : [];
  };
  const top = rows('top').length * ROW;
  const bottom = rows('bottom').length * ROW;
  const left = rows('left').length * ROW;
  const right = rows('right').length * ROW;

  const placeRows = (edge: string, vertical: boolean, cross: number, from: number, to: number) => {
    const place = (el: Element, a: number, b: number, c: number, d: number) =>
      boxes.set(el, vertical ? rect(c, a, d, b) : rect(a, c, b, d));
    const list = rows(edge);
    const edgeEl = edges.find((el) => el.getAttribute('data-dock-edge') === edge);
    if (!edgeEl) return;
    place(edgeEl, from, to, cross, cross + ROW * list.length);
    for (const dock of edgeEl.children) {
      const drawn = list.filter((row) => row.parentElement === dock);
      if (!drawn.length) continue;
      const first = list.indexOf(drawn[0]!);
      place(dock, from, to, cross + ROW * first, cross + ROW * (first + drawn.length));
    }
    list.forEach((row, i) => {
      const c = cross + i * ROW;
      place(row, from, to, c, c + ROW);
      const slots = visibleSlots(row);
      const ends = slots.filter((slot) => slot.hasAttribute('data-dock-end'));
      const starts = slots.filter((slot) => !slot.hasAttribute('data-dock-end'));
      starts.forEach((slot, j) => place(slot, from + j * BAR, from + (j + 1) * BAR, c, c + ROW));
      ends.forEach((slot, j) => place(slot, to - (ends.length - j) * BAR, to - (ends.length - j - 1) * BAR, c, c + ROW));
    });
  };
  placeRows('top', false, 0, 0, WIDTH);
  placeRows('bottom', false, HEIGHT - bottom, 0, WIDTH);
  placeRows('left', true, 0, top, HEIGHT - bottom);
  placeRows('right', true, WIDTH - right, top, HEIGHT - bottom);

  const strips = ownElements(root, '[data-dock-empty]');
  const on = (edge: string) => strips.filter((el) => el.getAttribute('data-dock-edge') === edge);
  const sides = on('left').length + on('right').length;
  const ends = on('top').length + on('bottom').length;
  const w = Math.max(0, Math.min(STRIP, (WIDTH - left - right) / Math.max(1, sides)));
  const h = Math.max(0, Math.min(STRIP, (HEIGHT - top - bottom) / Math.max(1, ends + Number(sides > 0))));
  const y0 = top + on('top').length * h;
  const y1 = HEIGHT - bottom - on('bottom').length * h;
  on('top').forEach((el, i) => boxes.set(el, rect(left, top + i * h, WIDTH - right, top + (i + 1) * h)));
  on('bottom').forEach((el, i) => boxes.set(el, rect(left, HEIGHT - bottom - (i + 1) * h, WIDTH - right, HEIGHT - bottom - i * h)));
  on('left').forEach((el, i) => boxes.set(el, rect(left + i * w, y0, left + (i + 1) * w, y1)));
  on('right').forEach((el, i) => boxes.set(el, rect(WIDTH - right - (i + 1) * w, y0, WIDTH - right - i * w, y1)));
  for (const layer of ownElements(root, '[data-dock-layer]')) boxes.set(layer, rect(0, 0, WIDTH, HEIGHT));
  for (const el of ownElements(root, '[data-dock-floating]')) {
    const x = px(el, '--dock-float-x');
    const y = px(el, '--dock-float-y');
    boxes.set(el, rect(x, y, x + BAR, y + ROW));
  }
  return boxes;
}

function box(this: Element): DOMRect {
  if (!this.matches('[data-toolbar-dock], [data-dock-layer], [data-dock-edge], [data-dock], [data-dock-row], [data-dock-bar], [data-dock-held]')) return EMPTY;
  const root = this.closest<HTMLElement>('[data-toolbar-dock]');
  return (root && dockGeometry(root).get(this)) ?? EMPTY;
}

/** Lays out the dock markers with fixed fixture sizes, for the file calling it, and cleans up after each test. */
export function installDockGeometry(): void {
  const realRect = Element.prototype.getBoundingClientRect;
  beforeAll(() => {
    Element.prototype.getBoundingClientRect = box;
  });
  afterAll(() => {
    Element.prototype.getBoundingClientRect = realRect;
  });
  afterEach(() => {
    cleanup();
    scroll.x = 0;
    scroll.y = 0;
  });
}

export const docks: DockSpec[] = [
  { id: 'top', edge: 'top' },
  { id: 'left', edge: 'left' },
  { id: 'bottom', edge: 'bottom' },
];

/** A bar that may sit in every dock, running vertical, drawn as a `Bar` of `nodes` or of one button. */
export function bar(id: string, extra: Partial<DockBar> = {}, nodes?: readonly BarNode[], onReorder?: (o: PrefOrder) => void): DockBar {
  const label = id[0]!.toUpperCase() + id.slice(1);
  return {
    id,
    label,
    docks: ['top', 'left', 'bottom'],
    vertical: true,
    render: (orientation: BarOrientation) => (
      <Bar label={label} lead="label" orientation={orientation} onReorder={onReorder}>
        {barNodeChildren(nodes ?? [{ kind: 'cell', path: `${id}.go`, content: <button type="button">{`${label} go`}</button> }], { cells: () => [] })}
      </Bar>
    ),
    ...extra,
  };
}

export const bars = [bar('file'), bar('view'), bar('shape')];
export const withPin = [...bars, bar('pin', { docks: ['top'] })];

/** A movable dock whose host takes up every move it is told of. */
export function Harness({ initial, onChange, with: offered = bars }: { initial: ToolbarLayout; onChange: (l: ToolbarLayout) => void; with?: DockBar[] }) {
  const [layout, setLayout] = useState(initial);
  return (
    <ToolbarDock
      docks={docks}
      bars={offered}
      layout={layout}
      movable
      onLayoutChange={(next) => {
        onChange(next);
        setLayout(next);
      }}
    />
  );
}

export const start = (top: string[][], left: string[][] = [], bottom: string[][] = []): ToolbarLayout => ({ docks: { top, left, bottom }, floating: {} });

/** Renders a {@link Harness} from `initial`, returning what it is told of each move. */
export const setup = (initial: ToolbarLayout, offered?: DockBar[]) => {
  const onChange = vi.fn<(l: ToolbarLayout) => void>();
  render(<Harness initial={initial} onChange={onChange} with={offered} />);
  return onChange;
};

export const handle = (label: string) => screen.getByRole('button', { name: `Move ${label} toolbar` });
export const wrapper = (id: string) => document.querySelector(`[data-dock-bar="${id}"]`)!;
export const pt = (x: number, y: number) => ({ pointerId: 1, button: 0, buttons: 1, pointerType: 'mouse', clientX: x, clientY: y });

/** Presses `el` at `from`, and moves through `path` without releasing. */
export function press(el: Element, from: [number, number], path: [number, number][]) {
  fireEvent.pointerDown(el, pt(...from));
  for (const p of path) fireEvent.pointerMove(document, pt(...p));
}
export const release = (at: [number, number]) => fireEvent.pointerUp(document, { ...pt(...at), buttons: 0 });
