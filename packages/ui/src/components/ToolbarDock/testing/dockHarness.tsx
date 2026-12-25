import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import type { PrefOrder } from '@weasel-js/prefs';
import { Bar, type BarOrientation } from '../../Bar';
import { barNodeChildren, type BarNode } from '../../PrefsBar';
import { ToolbarDock } from '../ToolbarDock';
import { rowSlots } from '../dockDrop';
import type { DockBar, DockSpec, ToolbarLayout } from '../layout';

// jsdom lays nothing out. Each dock stacks rows 30 px deep across its edge, and sets each bar 100 px long along the
// row: top from y 0 and bottom from y 500 along x from 0, left from x 0 along y from 100. The dock's root spans
// 800 by 600 from the origin, and so does the floating layer over it. Everything moves by `scroll`, as content does
// when a pane round it scrolls. A lifted bar's held slot stands where its bar was.
const GEO: Record<string, { vertical: boolean; cross: number; along: number }> = {
  top: { vertical: false, cross: 0, along: 0 },
  bottom: { vertical: false, cross: 500, along: 0 },
  left: { vertical: true, cross: 0, along: 100 },
};
const EMPTY = { x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => {} } as DOMRect;

/** How far the drawn docks have scrolled from where the geometry above puts them. */
export const scroll = { x: 0, y: 0 };

const rect = (left: number, top: number, right: number, bottom: number) => {
  const [l, t, r, b] = [left - scroll.x, top - scroll.y, right - scroll.x, bottom - scroll.y];
  return { x: l, y: t, left: l, top: t, right: r, bottom: b, width: r - l, height: b - t, toJSON: () => {} } as DOMRect;
};

function box(this: Element): DOMRect {
  if (this.matches('[data-toolbar-dock], [data-dock-layer]')) return rect(0, 0, 800, 600);
  const dock = this.closest('[data-dock]');
  const geo = dock && GEO[dock.getAttribute('data-dock')!];
  if (!dock || !geo || !(this.matches('[data-dock], [data-dock-row], [data-dock-bar], [data-dock-held]'))) return EMPTY;
  const rows = dock.querySelectorAll(':scope > [data-dock-row]').length;
  const row = this.closest('[data-dock-row]');
  const i = row ? Number(row.getAttribute('data-dock-row')) : 0;
  let [c0, c1] = row ? [geo.cross + 30 * i, geo.cross + 30 * (i + 1)] : [geo.cross, geo.cross + 30 * rows];
  let [a0, a1] = [geo.along, geo.along + 600];
  if (this.matches('[data-dock-bar], [data-dock-held]')) {
    const j = rowSlots(row!).indexOf(this as HTMLElement);
    [a0, a1] = [geo.along + 100 * j, geo.along + 100 * (j + 1)];
  }
  if (geo.vertical) [a0, a1, c0, c1] = [c0, c1, a0, a1];
  return rect(a0, c0, a1, c1);
}

/** Lays out the docks a test draws as described above, for the file calling it, and cleans up after each test. */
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
