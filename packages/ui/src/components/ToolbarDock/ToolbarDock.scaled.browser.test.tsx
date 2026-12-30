/** A dock drawn at another size than its own px, by a transform or a zoom above it, or in a pane that scrolls. */
import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { useDockHandle } from '@weasel-js/ui/components/ToolbarDock';
import { ToolbarDock } from './ToolbarDock';
import type { DockBar, DockSpec, ToolbarLayout } from './layout';
import s from './ToolbarDock.browser.test.module.css';

type Pt = { x: number; y: number };
const mid = (el: Element): Pt => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
const to = (p: Pt) => ({ to: [p.x, p.y] as [number, number] });
const line = (a: Pt, b: Pt, n = 12): Pt[] => Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }));
const handle = (label: string) => screen.getByRole('button', { name: `Move ${label} toolbar` });
const docked = (id: string) => document.querySelector(`[data-dock-row] [data-dock-bar="${id}"]`)!;
const floating = (id: string) => document.querySelector(`[data-dock-floating][data-dock-bar="${id}"]`)!;
const layer = () => document.querySelector('[data-dock-layer]')!.getBoundingClientRect();

function Grip({ label }: { label: string }) {
  const h = useDockHandle();
  return <span style={{ display: 'inline-block', inlineSize: 80, blockSize: 24 }} {...h?.props}>{label}</span>;
}

const docks: DockSpec[] = [{ id: 'top', edge: 'top' }];
const bars: DockBar[] = ['file', 'view'].map((id) => ({ id, label: id, docks: ['top'], float: true, render: () => <Grip label={id} /> }));

let layouts: ToolbarLayout[] = [];
function Host({ initial }: { initial: ToolbarLayout }) {
  const [layout, setLayout] = useState(initial);
  return (
    <div className={s.frame}>
      <ToolbarDock docks={docks} bars={bars} layout={layout} movable onLayoutChange={(next) => { layouts.push(next); setLayout(next); }} />
    </div>
  );
}

const DOCKED: ToolbarLayout = { docks: { top: [['file', 'view']] }, floating: {} };
const AFLOAT: ToolbarLayout = { docks: { top: [['view']] }, floating: { file: { x: 200, y: 150, anchor: null, orientation: 'horizontal' } } };

beforeEach(async () => {
  layouts = [];
  await page.viewport(800, 600);
});
afterEach(async () => {
  await commands.pointer([{ up: true }, { to: [790, 590] }]);
  cleanup();
});

const WRAPS: [string, CSSProperties][] = [
  ['a transform scale', { transform: 'scale(0.5)', transformOrigin: '0 0' }],
  ['a CSS zoom', { zoom: 0.5 }],
];

describe.each(WRAPS)('under %s', (_, style) => {
  const draw = (initial: ToolbarLayout, children?: ReactNode) => render(<div style={style}><Host initial={initial} />{children}</div>);

  test('a bar torn off its dock stays under the pointer where it is let go', async () => {
    draw(DOCKED);
    const grab = mid(handle('file'));
    const box = docked('file').getBoundingClientRect();
    const drop = { x: layer().left + layer().width / 2, y: layer().top + layer().height / 2 };
    await commands.pointer([to(grab), { down: true }, ...line(grab, drop).slice(1).map(to), { up: true }]);
    expect(layouts).toHaveLength(1);
    const placed = floating('file').getBoundingClientRect();
    expect(placed.left - box.left).toBeCloseTo(drop.x - grab.x, 0);
    expect(placed.top - box.top).toBeCloseTo(drop.y - grab.y, 0);
  });

  test('a floating bar dragged stays under the pointer', async () => {
    draw(AFLOAT);
    const grab = mid(handle('file'));
    const box = floating('file').getBoundingClientRect();
    const drop = { x: grab.x + 40, y: grab.y + 30 };
    await commands.pointer([to(grab), { down: true }, ...line(grab, drop).slice(1).map(to), { up: true }]);
    const placed = floating('file').getBoundingClientRect();
    expect(placed.left - box.left).toBeCloseTo(drop.x - grab.x, 0);
    expect(placed.top - box.top).toBeCloseTo(drop.y - grab.y, 0);
  });

  test('Alt+Enter floats a bar where it was drawn', async () => {
    draw(DOCKED);
    const box = docked('view').getBoundingClientRect();
    handle('view').focus();
    await userEvent.keyboard('{Alt>}{Enter}{/Alt}');
    expect(layouts).toHaveLength(1);
    await expect.poll(() => document.querySelector('[data-dock-floating][data-dock-bar="view"][data-placed]')).not.toBeNull();
    const placed = floating('view').getBoundingClientRect();
    expect(placed.left).toBeCloseTo(box.left, 0);
    expect(placed.top).toBeCloseTo(box.top, 0);
  });
});

test('a pane scrolled between the press and the lift leaves the bar under the pointer', async () => {
  render(
    <div data-testid="pane" style={{ position: 'absolute', inset: 0, overflow: 'auto' }}>
      <div style={{ position: 'relative', blockSize: 1600 }}><Host initial={DOCKED} /></div>
    </div>,
  );
  const pane = screen.getByTestId('pane');
  const grab = mid(handle('file'));
  const box = docked('file').getBoundingClientRect();
  await commands.pointer([to(grab), { down: true }]);
  pane.scrollTop = 20;
  await expect.poll(() => docked('file').getBoundingClientRect().top).toBeCloseTo(box.top - 20, 0);
  const drop = { x: grab.x + 200, y: grab.y + 180 };
  await commands.pointer([...line(grab, drop).slice(1).map(to), { up: true }]);
  expect(layouts).toHaveLength(1);
  const placed = floating('file').getBoundingClientRect();
  expect(placed.left - box.left).toBeCloseTo(drop.x - grab.x, 0);
  expect(placed.top - box.top).toBeCloseTo(drop.y - grab.y, 0);
});

describe.each(['ltr', 'rtl'] as const)('dock coordinates in %s', (direction) => {
  test.each(['scaleX(-1)', 'scaleY(-1)', 'scale(0.5)', 'scale(2)'])('inserts before the first bar under %s', async (transform) => {
    const offered = [...bars, ...['pick', 'shape'].map((id) => ({ ...bars[0]!, id, label: id, float: false, render: () => <Grip label={id} /> }))];
    const layout: ToolbarLayout = { docks: { top: [['pick'], ['file', 'view'], ['shape']] }, floating: {} };
    render(
      <div style={{ position: 'absolute', left: 200, top: 150, width: 320, height: 180, transform, direction }}>
        <ToolbarDock docks={docks} bars={offered} layout={layout} movable onLayoutChange={(next) => layouts.push(next)} />
      </div>,
    );
    const grab = mid(handle('shape'));
    const first = docked('file').getBoundingClientRect();
    const startOnRight = (direction === 'rtl') !== (transform === 'scaleX(-1)');
    const drop = { x: startOnRight ? first.right - 5 : first.left + 5, y: (first.top + first.bottom) / 2 };
    await commands.pointer([to(grab), { down: true }, ...line(grab, drop).slice(1).map(to), { up: true }]);
    expect(layouts.at(-1)?.docks.top).toEqual([['pick'], ['shape', 'file', 'view']]);
  });

  test.each([0.5, 2])('uses dock pixels for tear distance at scale %s', async (scale) => {
    render(
      <div style={{ position: 'absolute', left: 200, top: 150, width: 320, height: 180, transform: `scale(${scale})`, direction }}>
        <ToolbarDock docks={docks} bars={bars} layout={DOCKED} movable onLayoutChange={(next) => layouts.push(next)} />
      </div>,
    );
    const grab = mid(handle('file'));
    const row = docked('file').getBoundingClientRect();
    const inside = { x: grab.x, y: row.bottom + 20 * scale };
    const outside = { x: grab.x, y: row.bottom + 28 * scale };
    await commands.pointer([to(grab), { down: true }, to(inside)]);
    expect(document.querySelector('[data-dock-held="file"]')).toBeNull();
    await commands.pointer([to(outside)]);
    expect(document.querySelector('[data-dock-held="file"]')).not.toBeNull();
    await commands.pointer([{ up: true }]);
    expect(layouts.at(-1)?.floating.file).toBeDefined();
  });
});
