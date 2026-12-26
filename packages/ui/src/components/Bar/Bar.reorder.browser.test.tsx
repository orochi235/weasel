import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { ActionsProvider } from '@weasel-js/routing/react';
import type { Action } from '@weasel-js/routing';
import { arcShape } from '@weasel-js/geom';
import type { PrefGroup, PrefLeaf, PrefOrder } from '@weasel-js/prefs';
import { Along } from '@weasel-js/ui/components/Along';
import { PrefsBar, type PrefsBarProps } from '@weasel-js/ui/components/PrefsBar';
import { Bar } from '@weasel-js/ui/components/Bar';
import s from './Bar.reorder.browser.test.module.css';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';

const KEYS = ['a', 'b', 'c', 'd'] as const;
let presses: string[] = [];
let orders: PrefOrder[] = [];
const ACTIONS: Action[] = [
  ...KEYS.map((key): Action => ({ id: `t.${key}`, label: key.toUpperCase(), invoker: { timing: 'immediate', run: () => { presses.push(key); } } })),
  ...['front', 'back'].map((id): Action => ({ id, label: id, group: 'arrange', invoker: { timing: 'immediate', run: () => { presses.push(id); } } })),
];
const act = (key: string): PrefLeaf => ({ kind: 'action', name: key.toUpperCase(), description: '', default: undefined, action: `t.${key}` }) as PrefLeaf;
const FOUR: PrefGroup = { name: 'Tools', children: Object.fromEntries(KEYS.map((key) => [key, act(key)])) };
const ARRANGE: PrefGroup = {
  name: 'Tools',
  children: { a: act('a'), arrange: { kind: 'actions', name: 'Arrange', description: '', default: undefined, group: 'arrange' } as PrefLeaf },
};

const host = (node: ReactNode) => (
  <ActionsProvider>
    <RegisterActions actions={ACTIONS} />
    {node}
  </ActionsProvider>
);

const bar = (props: Partial<PrefsBarProps> = {}) => <PrefsBar schema={FOUR} label="Tools" onReorder={(order) => orders.push(order)} {...props} />;

type Pt = { x: number; y: number };
const mid = (el: Element): Pt => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
const to = (p: Pt) => ({ to: [p.x, p.y] as [number, number] });
const button = (name: string) => screen.getByRole('button', { name });

/** A real mouse dragged through `path` with the platform's command key held the whole way. */
async function modDrag(path: Pt[]) {
  await userEvent.keyboard('{ControlOrMeta>}');
  await commands.pointer([to(path[0]!), { down: true }, ...path.slice(1).map(to), { up: true }]);
  await userEvent.keyboard('{/ControlOrMeta}');
}

/** `n` steps from `a` to `b`, so the drag passes its threshold as a hand would rather than in one jump. */
const line = (a: Pt, b: Pt, n = 12): Pt[] => Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }));

beforeEach(async () => {
  presses = [];
  orders = [];
  await page.viewport(800, 600);
});
afterEach(async () => {
  await commands.pointer([{ up: true }, { to: [790, 590] }]);
  cleanup();
});

test('a Cmd-drag along a straight bar reorders it once, and a plain click on the same button runs its action once', async () => {
  render(host(<div className={s.line}>{bar()}</div>));
  const past = mid(button('C'));
  await modDrag(line(mid(button('A')), { x: past.x + 4, y: past.y }));
  expect(orders).toEqual([{ '': ['b', 'c', 'a', 'd'] }]);
  expect(presses).toEqual([]);
  expect(document.querySelector('[data-bar-dragging], [data-bar-drop]')).toBeNull();

  await commands.pointer([to(mid(button('A'))), { down: true }, { up: true }]);
  expect(presses).toEqual(['a']);
});

test('a Cmd-drag along a straight bar under a rotated ancestor reorders it along its own line', async () => {
  // Turned a quarter, the bar's line runs down the screen: a drag down it, A past C, moves A after C.
  render(host(<div style={{ transform: 'rotate(90deg)', transformOrigin: '0 0', position: 'absolute', left: 300, top: 40 }}>{bar()}</div>));
  const past = mid(button('C'));
  await modDrag(line(mid(button('A')), { x: past.x, y: past.y + 4 }));
  expect(orders).toEqual([{ '': ['b', 'c', 'a', 'd'] }]);
});

test('a Cmd-drag across a wrapped bar under a rotated ancestor drops on the line it is across from', async () => {
  render(host(<div style={{ transform: 'rotate(90deg)', transformOrigin: '0 0', position: 'absolute', left: 300, top: 40 }}><div style={{ inlineSize: 90 }}>{bar({ wrap: true })}</div></div>));
  // Rotated, each wrapped line runs down the screen, and a later line lies to the left of an earlier one.
  const b = mid(button('B'));
  const lines = new Set(['A', 'B', 'C', 'D'].map((n) => Math.round(mid(button(n)).x)));
  expect(lines.size).toBeGreaterThan(1);
  const last = mid(button('D'));
  await modDrag(line(b, { x: last.x, y: last.y + 6 }));
  expect(orders).toEqual([{ '': ['a', 'c', 'd', 'b'] }]);
});

test('a Cmd-drag along a curved bar reorders it', async () => {
  const shape = arcShape({ center: { x: 120, y: 120 }, radius: 100, start: 290, end: 70 });
  render(host(<div className={s.box}><Along shape={shape}>{bar()}</Along></div>));
  const box = document.querySelector(`.${s.box}`)!.getBoundingClientRect();
  const c = { x: box.left + 120, y: box.top + 120 };
  const bearing = (p: Pt) => Math.atan2(p.x - c.x, c.y - p.y);
  const onCircle = (rad: number): Pt => ({ x: c.x + 100 * Math.sin(rad), y: c.y - 100 * Math.cos(rad) });
  const from = bearing(mid(button('A')));
  const past = bearing(mid(button('C'))) + (5 * Math.PI) / 180;
  await modDrag(Array.from({ length: 25 }, (_, i) => onCircle(from + ((past - from) * i) / 24)));
  expect(orders).toEqual([{ '': ['b', 'c', 'a', 'd'] }]);
  expect(presses).toEqual([]);
});

test.each([['the top', 290, 70], ['the bottom, each button turned upright,', 110, 250]])('a Cmd-drag inside an actions run on %s of a curve moves a button past the next', async (_, start, end) => {
  const shape = arcShape({ center: { x: 120, y: 120 }, radius: 100, start, end });
  render(host(<div className={s.box}><Along shape={shape}><PrefsBar schema={ARRANGE} label="Tools" onReorder={(order) => orders.push(order)} /></Along></div>));
  const [a, b] = [mid(button('front')), mid(button('back'))];
  await modDrag(line(a, { x: b.x + (b.x - a.x) * 0.15, y: b.y + (b.y - a.y) * 0.15 }));
  expect(orders).toEqual([{ arrange: ['back', 'front'] }]);
});

test('a marked actions button lays out where an unmarked one does', async () => {
  const boxOf = () => button('front').getBoundingClientRect().toJSON() as DOMRect;
  render(host(<div className={s.line}><PrefsBar schema={ARRANGE} label="Tools" /></div>));
  const bare = boxOf();
  cleanup();
  render(host(<div className={s.line}><PrefsBar schema={ARRANGE} label="Tools" onReorder={() => {}} /></div>));
  expect(document.querySelector('[data-bar-unit="front"]')).not.toBeNull();
  expect(boxOf()).toEqual(bare);
});

test("a straight bar's reorder live region takes the bar as its containing block, so it cannot escape a scrolling pane", async () => {
  render(host(<div className={s.line}>{bar()}</div>));
  const status = document.querySelector<HTMLElement>('[data-bar-announce]')!;
  expect(status.offsetParent).toBe(screen.getByRole('toolbar', { name: 'Tools' }));
});

test('a drop marker on an item turned upright along a curve is drawn on the side the unit lands on', async () => {
  const shape = arcShape({ center: { x: 120, y: 120 }, radius: 100, start: 300, end: 60 });
  render(host(<div className={s.box}><Along shape={shape}>{bar()}</Along></div>));
  const cell = button('B').closest<HTMLElement>('[data-bar-item]')!;
  cell.setAttribute('data-bar-drop', 'before');
  cell.style.setProperty('--at-upright', '0deg');
  expect(getComputedStyle(cell).boxShadow).toMatch(/ -2px 0px 0px/);
  cell.style.setProperty('--at-upright', '180deg');
  expect(getComputedStyle(cell).boxShadow).toMatch(/ 2px 0px 0px/);
});

test("a straight bar in a curved bar's item marks a drop by its own line, whichever way the item turned", async () => {
  const shape = arcShape({ center: { x: 120, y: 120 }, radius: 100, start: 110, end: 250 });
  render(host(<div className={s.box}><Along shape={shape}><Bar label="Outer"><Bar label="Inner"><button>X</button><button>Y</button></Bar></Bar></Along></div>));
  const item = screen.getByRole('toolbar', { name: 'Inner' }).closest<HTMLElement>('[data-bar-item]')!;
  item.style.setProperty('--at-upright', '180deg');
  const cell = button('Y').closest<HTMLElement>('[data-bar-item]')!;
  cell.setAttribute('data-bar-drop', 'before');
  expect(getComputedStyle(cell).boxShadow).toMatch(/ -2px 0px 0px/);
  cell.setAttribute('data-bar-drop', 'after');
  expect(getComputedStyle(cell).boxShadow).toMatch(/ 2px 0px 0px/);
});

test('a drop marker on a curve that reads right to left is drawn on the side the unit lands on', async () => {
  const shape = arcShape({ center: { x: 120, y: 120 }, radius: 100, start: 110, end: 250 });
  render(host(<div className={s.box}><Along shape={shape}><PrefsBar schema={ARRANGE} label="Tools" onReorder={() => {}} /></Along></div>));
  const marked = (el: Element) => { el.setAttribute('data-bar-drop', 'after'); return getComputedStyle(el).boxShadow; };
  // The run goes on to the left of `a`; inside the run of actions, `back` is to the right of `front`.
  expect(mid(button('front')).x).toBeLessThan(mid(button('A')).x);
  expect(marked(button('A').closest('[data-bar-item]')!)).toMatch(/ -2px 0px 0px/);
  expect(mid(button('back')).x).toBeGreaterThan(mid(button('front')).x);
  expect(marked(document.querySelector('[data-bar-unit="front"]')!)).toMatch(/ 2px 0px 0px/);
});
