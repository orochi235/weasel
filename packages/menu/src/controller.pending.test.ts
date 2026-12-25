import { describe, expect, it, vi } from 'vitest';
import { createMenuController, type Scheduler } from './controller';
import type { MenuEntry } from './entries';

const item = (key: string): MenuEntry => ({ kind: 'item', key, label: key, run: () => {} });
const sub = (key: string, entries: MenuEntry[], disabled?: true): MenuEntry =>
  ({ kind: 'submenu', key, label: key, entries, ...(disabled ? { disabled } : {}) });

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
  let heard = 0;
  c.subscribe(() => { heard++; });
  return { c, advance, heard: () => heard };
}

describe('a pending submenu open through a redraw', () => {
  it('opens its row where the redraw moved it, without restarting the rest', () => {
    const { c, advance } = setup([item('a'), sub('s', [item('x')])]);
    c.hover(0, 1);
    advance(100);
    c.setEntries([item('new'), item('a'), sub('s', [item('x')])]);
    advance(100);
    expect(c.stack()).toEqual([2, null]);
  });

  it('is canceled when the redraw disables its row', () => {
    const { c, advance, heard } = setup([item('a'), sub('s', [item('x')])]);
    c.hover(0, 1);
    c.setEntries([item('a'), sub('s', [item('x')], true)]);
    const before = heard();
    advance(200);
    expect(c.stack()).toEqual([1]);
    expect(heard()).toBe(before);
  });

  it('is not re-armed when a later redraw makes its row a submenu again', () => {
    const { c, advance } = setup([sub('s', [item('x')])]);
    c.hover(0, 0);
    advance(50);
    c.setEntries([item('s')]);
    advance(50);
    c.setEntries([sub('s', [item('y')])]);
    advance(200);
    expect(c.stack()).toEqual([0]);
  });

  it('follows its row when a subscriber redraws on the highlight that armed it', () => {
    const { c, advance } = setup([sub('s', [item('x')]), item('i')]);
    let redrawn = false;
    c.subscribe(() => {
      if (redrawn) return;
      redrawn = true;
      c.setEntries([item('i'), sub('s', [item('x')])]);
    });
    c.hover(0, 0);
    expect(c.stack()).toEqual([1]);
    advance(200);
    expect(c.stack()).toEqual([1, null]);
  });

  it('arms nothing when a subscriber closes the menu on the highlight', () => {
    const { c, advance } = setup([sub('s', [item('x')])]);
    c.subscribe(() => { c.key('Tab'); });
    c.hover(0, 0);
    advance(200);
    expect(c.stack()).toEqual([0]);
  });
});

describe('a held-back hover through a redraw', () => {
  /** A open, its child's row highlighted, and the pointer heading into its panel across `b`. */
  function heading() {
    const r = setup([sub('a', [item('x'), item('y')]), item('b'), item('c')]);
    r.c.press(0, 0);
    r.c.setPanel(1, { x: 100, y: 0, width: 100, height: 40 });
    r.c.hover(1, 0);
    r.c.hover(0, 0, { x: 50, y: 10 });
    r.c.hover(0, 1, { x: 60, y: 12 });
    expect(r.c.stack()).toEqual([0, 0]);
    return r;
  }

  it('still lands on its row where the redraw moved it', () => {
    const { c, advance } = heading();
    c.setEntries([item('c'), sub('a', [item('x'), item('y')]), item('b')]);
    advance(300);
    expect(c.stack()).toEqual([2]);
  });

  it('is dropped with its timer when the redraw removes its row', () => {
    const { c, advance } = heading();
    c.setEntries([sub('a', [item('y')]), item('c')]);
    expect(c.stack()).toEqual([0]);
    advance(300);
    expect(c.stack()).toEqual([0]);
  });
});
