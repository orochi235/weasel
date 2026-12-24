import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { commands, page } from 'vitest/browser';
import { useDockHandle } from '@weasel-js/ui/components/ToolbarDock';
import { ToolbarDock } from './ToolbarDock';
import type { DockBar, DockSpec, ToolbarLayout } from './layout';
import s from './ToolbarDock.browser.test.module.css';

beforeEach(async () => {
  await page.viewport(800, 600);
});
afterEach(async () => {
  await commands.pointer([{ up: true }, { to: [790, 590] }]);
  cleanup();
});

type Pt = { x: number; y: number };
const mid = (el: Element): Pt => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
const to = (p: Pt) => ({ to: [p.x, p.y] as [number, number] });
const line = (a: Pt, b: Pt, n = 12): Pt[] => Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }));
const handle = (label: string) => screen.getByRole('button', { name: `Move ${label} toolbar` });

const top: DockSpec[] = [{ id: 'top', edge: 'top' }];

function Grip({ label }: { label: string }) {
  const h = useDockHandle();
  return <span {...h?.props}>{label}</span>;
}

test('a custom handle spreading useDockHandle’s props takes no touch scroll', () => {
  const bars: DockBar[] = [{ id: 'custom', label: 'Custom', docks: ['top'], render: () => <Grip label="Custom" /> }];
  render(
    <div className={s.frame}>
      <ToolbarDock docks={top} bars={bars} movable />
    </div>,
  );
  expect(getComputedStyle(screen.getByRole('button', { name: 'Move Custom toolbar' })).touchAction).toBe('none');
});

test('a floating bar being dragged paints over the floating bars that stay put', async () => {
  const bars: DockBar[] = ['one', 'two'].map((id) => ({ id, label: id, docks: ['top'], float: true, render: () => <Grip label={id} /> }));
  const layout: ToolbarLayout = { docks: { top: [] }, floating: { one: { x: 40, y: 40, anchor: null, orientation: 'horizontal' }, two: { x: 300, y: 200, anchor: null, orientation: 'horizontal' } } };
  render(
    <div className={s.frame}>
      <ToolbarDock docks={top} bars={bars} layout={layout} onLayoutChange={() => {}} movable />
    </div>,
  );
  const grab = mid(handle('one'));
  const over = mid(handle('two'));
  await commands.pointer([to(grab), { down: true }, ...line(grab, over).slice(1).map(to)]);
  expect(document.elementFromPoint(over.x, over.y)).toBe(handle('one'));
});

test('a dock nested in a side dock’s bar keeps its top row horizontal', () => {
  const inner: DockBar[] = [{ id: 'a', label: 'A', docks: ['top'], render: () => <Grip label="A" /> }];
  const outer: DockBar[] = [
    { id: 'nest', label: 'Nest', docks: ['left'], vertical: true, render: () => <ToolbarDock docks={top} bars={inner} /> },
  ];
  render(
    <div className={s.frame}>
      <ToolbarDock docks={[{ id: 'left', edge: 'left' }]} bars={outer} />
    </div>,
  );
  const rows = document.querySelectorAll<HTMLElement>('[data-dock-row]');
  expect(rows).toHaveLength(2);
  expect(getComputedStyle(rows[0]!).flexDirection).toBe('column');
  expect(getComputedStyle(rows[1]!).flexDirection).toBe('row');
});

test('a row whose end bars are all hidden spends no gap on its spring', () => {
  const bars: DockBar[] = [
    { id: 'shown', label: 'Shown', docks: ['top'], render: () => <Grip label="Shown" /> },
    { id: 'hidden', label: 'Hidden', docks: ['top'], render: () => null },
  ];
  const layout: ToolbarLayout = { docks: { top: [['shown', 'hidden']] }, floating: {}, atEnd: ['hidden'] };
  render(
    <div className={s.frame}>
      <ToolbarDock docks={top} bars={bars} layout={layout} />
    </div>,
  );
  const row = document.querySelector<HTMLElement>('[data-dock-row]')!;
  row.style.inlineSize = 'max-content';
  const slot = document.querySelector('[data-dock-bar="shown"]')!.getBoundingClientRect();
  expect(row.getBoundingClientRect().width).toBeCloseTo(slot.width, 0);
});

const EDGE: DockSpec[] = [{ id: 'full', edge: 'top' }, { id: 'one', edge: 'top' }, { id: 'two', edge: 'top' }];
const ANY: DockBar[] = ['a', 'b', 'c'].map((id) => ({ id, label: id, docks: ['full', 'one', 'two'], render: () => <Grip label={id} /> }));

function Edge({ seen }: { seen: ToolbarLayout[] }) {
  const [layout, setLayout] = useState<ToolbarLayout>({ docks: { full: [['a', 'b', 'c']] }, floating: {} });
  const accept = (next: ToolbarLayout) => {
    seen.push(next);
    setLayout(next);
  };
  return (
    <div className={s.frame}>
      <ToolbarDock docks={EDGE} bars={ANY} layout={layout} onLayoutChange={accept} movable />
    </div>
  );
}

/** Drags bar `id` by its handle onto the middle of the strip for empty dock `into`, and lets go there. */
async function dropOnStrip(id: string, into: string) {
  const grab = mid(handle(id));
  const off = { x: grab.x + 30, y: grab.y + 4 };
  await commands.pointer([to(grab), { down: true }, ...line(grab, off).slice(1).map(to)]);
  const strip = document.querySelector(`[data-dock-empty="${into}"]`)!;
  await commands.pointer(line(off, mid(strip)).slice(1).map(to));
  expect(strip).toHaveAttribute('data-dock-drop', 'row');
  await commands.pointer([{ up: true }]);
}

test('empty docks on one edge each take a drop, laid beside each other and past the edge’s drawn docks', async () => {
  const seen: ToolbarLayout[] = [];
  render(<Edge seen={seen} />);
  await dropOnStrip('c', 'two');
  await dropOnStrip('b', 'one');
  expect(seen.map((l) => l.docks)).toEqual([
    { full: [['a', 'b']], one: [], two: [['c']] },
    { full: [['a']], one: [['b']], two: [['c']] },
  ]);
});

test('an empty dock’s strip lies past a drawn dock on its edge, and past the strips before it', async () => {
  render(<Edge seen={[]} />);
  const grab = mid(handle('a'));
  await commands.pointer([to(grab), { down: true }, ...line(grab, { x: grab.x + 30, y: grab.y + 4 }).slice(1).map(to)]);
  const row = document.querySelector('[data-dock="full"]')!.getBoundingClientRect();
  const [one, two] = ['one', 'two'].map((id) => document.querySelector(`[data-dock-empty="${id}"]`)!.getBoundingClientRect());
  expect(one!.top).toBeGreaterThanOrEqual(row.bottom - 0.5);
  expect(two!.top).toBeGreaterThanOrEqual(one!.bottom - 0.5);
});

const Wide = ({ label }: { label: string }) => <span className={s.wide}><Grip label={label} /></span>;

test('a wrapping dock carries a row too long for it onto a second line, each bar at its full length', () => {
  const bars: DockBar[] = ['one', 'two', 'three'].map((id) => ({ id, label: id, docks: ['top'], render: () => <Wide label={id} /> }));
  const layout: ToolbarLayout = { docks: { top: [['one', 'two', 'three']] }, floating: {} };
  render(
    <div className={`${s.frame} ${s.narrow}`}>
      <ToolbarDock docks={[{ id: 'top', edge: 'top', wrap: true }]} bars={bars} layout={layout} movable />
    </div>,
  );
  const [one, two, three] = ['one', 'two', 'three'].map((id) => document.querySelector(`[data-dock-bar="${id}"]`)!.getBoundingClientRect());
  expect(two!.top).toBe(one!.top);
  expect(three!.top).toBeGreaterThanOrEqual(one!.bottom);
  expect([one!.width, two!.width, three!.width]).toEqual([180, 180, 180]);
});

function Nothing() {
  return null;
}

test('a dock whose bars all render an element that draws nothing takes no room', () => {
  const bars: DockBar[] = [{ id: 'quiet', label: 'Quiet', docks: ['top'], render: () => <Nothing /> }];
  const { container } = render(
    <div className={s.frame}>
      <ToolbarDock docks={top} bars={bars} />
    </div>,
  );
  const dock = container.querySelector('[data-dock="top"]')!;
  expect(getComputedStyle(dock).display).toBe('none');
});
