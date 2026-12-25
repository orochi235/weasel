import { describe, expect, it, vi } from 'vitest';
import { createMenuController, type Scheduler } from './controller';
import type { MenuEntry } from './entries';

const item = (key: string): MenuEntry => ({ kind: 'item', key, label: key, run: () => {} });
const sub = (key: string, entries: MenuEntry[]): MenuEntry => ({ kind: 'submenu', key, label: key, entries });

function setup(entries: MenuEntry[]) {
  let now = 0;
  let timers: { at: number; fn: () => void }[] = [];
  const scheduler: Scheduler = {
    now: () => now,
    set(fn, ms) {
      const t = { at: now + ms, fn };
      timers.push(t);
      return () => { timers = timers.filter((x) => x !== t); };
    },
  };
  const advance = (ms: number) => {
    now += ms;
    const due = timers.filter((t) => t.at <= now);
    timers = timers.filter((t) => t.at > now);
    for (const t of due) t.fn();
  };
  const c = createMenuController({ entries, onClose: vi.fn(), scheduler });
  c.setPanel(0, { x: 0, y: 0, width: 100, height: 100 });
  return { c, advance };
}

describe('the diagonal allowance', () => {
  it('forgets a submenu panel once a press opens another row\'s submenu at its level', () => {
    const { c } = setup([sub('a', [item('a1')]), sub('b', [item('b1')]), item('c')]);
    c.press(0, 0);
    c.setPanel(1, { x: 100, y: 0, width: 100, height: 40 });
    c.hover(0, 0, { x: 50, y: 10 });
    c.press(0, 1);
    expect(c.stack()).toEqual([1, null]);
    // Heading toward where a's panel was, before the renderer has placed b's.
    c.hover(0, 2, { x: 60, y: 12 });
    expect(c.stack()).toEqual([2]);
  });
});

describe('a press on the open submenu\'s row', () => {
  it('drops a hover the diagonal allowance held back for a sibling', () => {
    const { c, advance } = setup([sub('a', [item('a1')]), sub('b', [item('b1')]), item('c')]);
    c.press(0, 0);
    c.setPanel(1, { x: 100, y: 0, width: 100, height: 40 });
    c.hover(0, 0, { x: 50, y: 10 });
    c.hover(0, 1, { x: 60, y: 12 });
    expect(c.stack()).toEqual([0, null]);
    c.press(0, 0);
    advance(400);
    expect(c.stack()).toEqual([0, null]);
  });
});

describe('a press on a row a click does not act on', () => {
  it('leaves the open submenu and the highlight where they were', () => {
    const off: MenuEntry = { kind: 'submenu', key: 'off', label: 'off', disabled: true, entries: [item('x')] };
    const swatch: MenuEntry = { kind: 'color', key: 'ink', label: 'ink', value: '#000000' };
    const { c } = setup([sub('a', [item('a1')]), off, swatch]);
    c.press(0, 0);
    expect(c.stack()).toEqual([0, null]);
    c.press(0, 1);
    expect(c.stack()).toEqual([0, null]);
    c.press(0, 2);
    expect(c.stack()).toEqual([0, null]);
  });
});

describe('typeahead', () => {
  it('starts a new search in a submenu the pointer opened', () => {
    const { c, advance } = setup([item('open'), sub('share', [item('hide'), item('shout')])]);
    c.key('s');
    expect(c.stack()).toEqual([1]);
    c.hover(0, 1);
    advance(200);
    expect(c.stack()).toEqual([1, null]);
    c.key('h');
    expect(c.stack()).toEqual([1, 0]);
  });
});

describe('a pending submenu open', () => {
  it('survives a typed letter that finds no row', () => {
    const { c, advance } = setup([item('cut'), sub('arrange', [item('forward')])]);
    c.hover(0, 1);
    advance(100);
    expect(c.key('z')).toBe(true);
    advance(100);
    expect(c.stack()).toEqual([1, null]);
  });
});

describe('the diagonal allowance after the keyboard moves', () => {
  it('follows the pointer onto a row once the keyboard has opened a submenu', () => {
    const { c } = setup([item('a'), item('b'), item('c'), sub('d', [item('d1')])]);
    c.hover(0, 0, { x: 50, y: 10 });
    c.key('ArrowDown');
    c.key('ArrowDown');
    c.key('ArrowDown');
    c.key('ArrowRight');
    expect(c.stack()).toEqual([3, 0]);
    c.setPanel(1, { x: 100, y: 0, width: 100, height: 60 });
    c.hover(0, 1, { x: 60, y: 12 });
    expect(c.stack()).toEqual([1]);
  });
});
