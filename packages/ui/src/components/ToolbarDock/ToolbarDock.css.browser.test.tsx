import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { commands, page } from 'vitest/browser';
import { useDockHandle } from '@weasel-js/ui/components/ToolbarDock';
import { ToolbarDock } from './ToolbarDock';
import type { DockBar, DockSpec, ToolbarLayout } from './layout';
import { dockGeometry } from './testing/dockHarness';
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
  const bars: DockBar[] = [{ id: 'custom', label: 'Custom', docks: ['top'], render: () => <div><Grip label="Custom" /></div> }];
  render(
    <div className={s.frame}>
      <ToolbarDock docks={top} bars={bars} movable onLayoutChange={() => {}} />
    </div>,
  );
  const style = getComputedStyle(screen.getByRole('button', { name: 'Move Custom toolbar' }));
  expect(style.touchAction).toBe('none');
  expect(style.display).not.toBe('inline');
});

test('empty dock targets share a short and narrow workspace', async () => {
  const docks: DockSpec[] = [...top];
  for (const edge of ['top', 'bottom', 'left', 'right'] as const) {
    for (let i = 0; i < 3; i++) docks.push({ id: `${edge}-${i}`, edge });
  }
  const bars: DockBar[] = [{
    id: 'file', label: 'File', docks: docks.map((dock) => dock.id), vertical: true, float: true,
    render: () => <Grip label="File" />,
  }];
  const { container } = render(
    <div className={`${s.frame} ${s.compact}`}>
      <ToolbarDock docks={docks} bars={bars} movable onLayoutChange={() => {}} />
    </div>,
  );
  const grip = mid(handle('File'));
  await commands.pointer([to(grip), { down: true }, ...line(grip, { x: grip.x, y: grip.y + 70 }).map(to)]);
  const strips = Array.from(container.querySelectorAll('[data-dock-empty]'));
  expect(strips).toHaveLength(12);
  const rectangles = strips.map((el) => el.getBoundingClientRect());
  for (const [index, box] of rectangles.entries()) {
    expect(box.width).toBeGreaterThan(0);
    expect(box.height).toBeGreaterThan(0);
    for (const other of rectangles.slice(index + 1)) {
      const overlap = Math.min(box.right, other.right) - Math.max(box.left, other.left) > 0.1 &&
        Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 0.1;
      expect(overlap).toBe(false);
    }
  }
});

test('the pointer fixture matches browser geometry for visible slots and empty targets', async () => {
  const docks: DockSpec[] = [...top, { id: 'left', edge: 'left' }, { id: 'bottom', edge: 'bottom' }];
  const bars: DockBar[] = ['Start', 'Hidden', 'End', 'Floating'].map((label) => ({
    id: label, label, docks: docks.map((dock) => dock.id), vertical: true, float: true,
    render: () => label === 'Hidden' ? <Nothing /> : <div className={s.fixtureBar}><Grip label={label} /></div>,
  }));
  const layout: ToolbarLayout = {
    docks: { top: [['Start', 'Hidden', 'End']] },
    atEnd: ['End'],
    floating: { Floating: { x: 300, y: 200, anchor: null, orientation: 'horizontal' } },
  };
  const { container } = render(
    <div className={s.fixture}>
      <ToolbarDock docks={docks} bars={bars} layout={layout} movable onLayoutChange={() => {}} />
    </div>,
  );
  const grip = mid(handle('Floating'));
  await commands.pointer([to(grip), { down: true }, to({ x: grip.x + 30, y: grip.y })]);
  const root = container.querySelector<HTMLElement>('[data-toolbar-dock]')!;
  expect(root.querySelectorAll('[data-dock-empty]')).toHaveLength(2);
  const fixture = dockGeometry(root);
  for (const el of root.querySelectorAll('[data-dock-bar], [data-dock-empty]')) {
    const actual = el.getBoundingClientRect();
    const expected = fixture.get(el);
    // A slot that draws nothing takes no room, wherever its row aligns it.
    if (!expected) expect([actual.width, actual.height]).toEqual([0, 0]);
    else expect([actual.left, actual.top, actual.width, actual.height]).toEqual([expected.left, expected.top, expected.width, expected.height]);
  }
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
      <ToolbarDock docks={[{ id: 'top', edge: 'top', wrap: true }]} bars={bars} layout={layout} movable onLayoutChange={() => {}} />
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
  expect(getComputedStyle(dock).position).toBe('absolute');
});

const CORNER: DockSpec[] = [{ id: 'top', edge: 'top' }, { id: 'left', edge: 'left' }, { id: 'home', edge: 'bottom' }];
const MOVER: DockBar[] = ['a', 'b'].map((id) => ({ id, label: id, docks: ['home', 'top', 'left'], vertical: true, render: () => <Grip label={id} /> }));

function Corner({ initial, seen, dir }: { initial: ToolbarLayout; seen: ToolbarLayout[]; dir: 'ltr' | 'rtl' }) {
  const [layout, setLayout] = useState(initial);
  return (
    <div dir={dir} className={s.frame}>
      <ToolbarDock docks={CORNER} bars={MOVER} layout={layout} onLayoutChange={(next) => { seen.push(next); setLayout(next); }} movable />
    </div>
  );
}

const overlaps = (a: DOMRect, b: DOMRect) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

/** Lifts bar `a` from the home dock, leaving the pointer down. */
async function liftA() {
  const grab = mid(handle('a'));
  await commands.pointer([to(grab), { down: true }, ...line(grab, { x: grab.x + 30, y: grab.y - 40 }).slice(1).map(to)]);
  return { x: grab.x + 30, y: grab.y - 40 };
}

for (const dir of ['ltr', 'rtl'] as const) {
  test(`${dir}: no empty dock's strip covers another strip or a drawn dock`, async () => {
    const cases: [string[][], string[][]][] = [[[['b']], []], [[], [['b']]], [[], []]];
    for (const [top, left] of cases) {
      render(<Corner dir={dir} seen={[]} initial={{ docks: { top, left, home: [['a']] }, floating: {} }} />);
      await liftA();
      const strips = Array.from(document.querySelectorAll('[data-dock-empty]'), (el) => el.getBoundingClientRect());
      const drawn = Array.from(document.querySelectorAll('[data-dock]'), (el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
      expect(strips.length).toBeGreaterThan(0);
      for (const [i, strip] of strips.entries()) {
        for (const other of strips.slice(i + 1)) expect(overlaps(strip, other)).toBe(false);
        for (const dock of drawn) expect(overlaps(strip, dock)).toBe(false);
      }
      await commands.pointer([{ up: true }]);
      cleanup();
    }
  });

  test(`${dir}: a drop in the corner of empty top and left docks goes to the top strip drawn there`, async () => {
    const seen: ToolbarLayout[] = [];
    render(<Corner dir={dir} seen={seen} initial={{ docks: { top: [], left: [], home: [['a']] }, floating: {} }} />);
    const at = await liftA();
    const strip = document.querySelector('[data-dock-empty="top"]')!.getBoundingClientRect();
    const corner = { x: dir === 'rtl' ? strip.right - 3 : strip.left + 3, y: strip.top + strip.height / 2 };
    await commands.pointer([...line(at, corner).slice(1).map(to), { up: true }]);
    expect(seen.at(-1)?.docks).toEqual({ top: [['a']], left: [], home: [['b']] });
  });
}

const Tall = ({ label }: { label: string }) => <span className={s.tall}><Grip label={label} /></span>;
const rect = (id: string) => document.querySelector(`[data-dock-bar="${id}"]`)!.getBoundingClientRect();

/** A wrapping dock on `edge` holding `row`, those in `atEnd` at its far end, `ghost` drawing nothing. */
function wrapped(edge: 'top' | 'left', row: string[], atEnd: string[]) {
  const vertical = edge === 'left';
  const bars: DockBar[] = row.map((id) => ({ id, label: id, docks: ['d'], vertical, render: () => (id === 'ghost' ? null : vertical ? <Tall label={id} /> : <Wide label={id} />) }));
  render(
    <div className={`${s.frame} ${vertical ? '' : s.narrow}`}>
      <ToolbarDock docks={[{ id: 'd', edge, wrap: true }]} bars={bars} layout={{ docks: { d: [row] }, floating: {}, atEnd }} />
    </div>,
  );
  return document.querySelector('[data-dock-row]')!.getBoundingClientRect();
}

for (const edge of ['top', 'left'] as const) {
  /** How far `id` falls short of the row's far end, along the row. */
  const shortOfEnd = (row: DOMRect, id: string) => (edge === 'top' ? row.right - rect(id).right : row.bottom - rect(id).bottom);
  /** Whether `id` starts a line after `before`'s. */
  const wrapsPast = (id: string, before: string) => (edge === 'top' ? rect(id).top >= rect(before).bottom - 0.5 : rect(id).left >= rect(before).right - 0.5);

  test(`a ${edge} wrap dock keeps an end bar wrapped alone at its line's far end`, () => {
    const row = wrapped(edge, ['one', 'two', 'three'], ['three']);
    expect(wrapsPast('three', 'one')).toBe(true);
    expect(shortOfEnd(row, 'three')).toBeLessThan(1);
  });

  test(`a ${edge} wrap dock keeps a wrapped end bar at the far end past a hidden end bar`, () => {
    const row = wrapped(edge, ['one', 'two', 'ghost', 'three'], ['ghost', 'three']);
    expect(wrapsPast('three', 'one')).toBe(true);
    expect(shortOfEnd(row, 'three')).toBeLessThan(1);
  });

  test(`a ${edge} wrap dock packs two end bars at the far end when they no longer fit beside the start bars`, () => {
    const row = wrapped(edge, ['one', 'two', 'three'], ['two', 'three']);
    expect(wrapsPast('three', 'one')).toBe(true);
    expect(shortOfEnd(row, 'three')).toBeLessThan(1);
    expect(shortOfEnd(row, 'two')).toBeGreaterThan(1);
  });

  test(`a ${edge} wrap dock spends no room on end bars that are all hidden`, () => {
    wrapped(edge, ['one', 'ghost'], ['ghost']);
    expect(getComputedStyle(document.querySelector('[data-dock-ends]')!).position).toBe('absolute');
  });
}

test('a hidden toolbar gives up its gap and keyboard slot, then rejoins its row when shown', async () => {
  const ids = ['one', 'quiet', 'two'];
  const bars: DockBar[] = ids.map((id) => ({
    id, label: id, docks: ['top'], render: () => <div hidden={id === 'quiet'} className={s.fixtureBar}><Grip label={id} /></div>,
  }));
  const layout: ToolbarLayout = { docks: { top: [ids] }, floating: {} };
  const moves: ToolbarLayout[] = [];
  const { container } = render(
    <div className={s.fixture}><ToolbarDock docks={top} bars={bars} layout={layout} movable onLayoutChange={(next) => moves.push(next)} /></div>,
  );
  const slot = (id: string) => container.querySelector(`[data-dock-bar="${id}"]`)!;
  expect(slot('two').getBoundingClientRect().left).toBe(slot('one').getBoundingClientRect().right);
  fireEvent.keyDown(handle('one'), { key: 'ArrowRight', altKey: true });
  expect(moves[0]?.docks.top).toEqual([['quiet', 'two', 'one']]);
  slot('quiet').querySelector('[hidden]')!.removeAttribute('hidden');
  await expect.poll(() => getComputedStyle(slot('quiet')).position).toBe('static');
  expect(slot('quiet').getBoundingClientRect().width).toBe(100);
});

test('a dock with only CSS-hidden content collapses and opens again', async () => {
  const bars: DockBar[] = [{ id: 'quiet', label: 'Quiet', docks: ['top'], render: () => <div style={{ display: 'none', height: 40 }}>Quiet</div> }];
  const { container } = render(<div className={s.frame}><ToolbarDock docks={top} bars={bars} /></div>);
  const dock = container.querySelector('[data-dock="top"]')!;
  const edge = dock.parentElement!;
  expect(edge.getBoundingClientRect().height).toBe(0);
  dock.querySelector<HTMLElement>('[style*="display"]')!.style.display = '';
  await expect.poll(() => edge.getBoundingClientRect().height).toBe(40);
});
