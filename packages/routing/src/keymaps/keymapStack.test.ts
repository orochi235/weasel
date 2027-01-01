import { describe, it, expect, vi } from 'vitest';
import { createFollowingKeymapStack, createKeymapStack, type InstalledKeymaps, type KeymapStack } from './keymapStack';

const ids = (s: ReturnType<typeof createKeymapStack>) => s.open().map((k) => k.id);

describe('createKeymapStack', () => {
  it('a tapped leader leaves its keymap open for one input', () => {
    const s = createKeymapStack();
    s.batch(() => s.push('loupe', 'Loupe', { heldBy: 'g1' }));
    s.release('g1');
    expect(ids(s)).toEqual(['loupe']);
    expect(s.innermost()?.heldBy).toBeUndefined();
    s.batch(() => s.inputSeen());
    expect(ids(s)).toEqual([]);
  });

  it('a held leader keeps its keymap open through input, and its release closes it', () => {
    const s = createKeymapStack();
    s.batch(() => s.push('loupe', 'Loupe', { heldBy: 'g1' }));
    s.batch(() => s.inputSeen());
    s.batch(() => s.inputSeen());
    expect(ids(s)).toEqual(['loupe']);
    s.release('g1');
    expect(ids(s)).toEqual([]);
  });

  it('defers closes to the end of the input', () => {
    const s = createKeymapStack();
    s.push('loupe', 'Loupe');
    s.batch(() => {
      s.inputSeen();
      expect(ids(s)).toEqual(['loupe']);
      expect(s.verdict()).toBe('taken');
    });
    expect(ids(s)).toEqual([]);
    expect(s.verdict()).toBeNull();
  });

  it('does not let the input that opened a level close it', () => {
    const s = createKeymapStack();
    s.push('outer', 'Outer');
    s.batch(() => {
      s.push('inner', 'Inner', { heldBy: 'g2' });
      s.inputSeen();
    });
    expect(ids(s)).toEqual(['outer', 'inner']);
  });

  it('closes the tapped levels beneath the one an input that went past them opened, down to the innermost held one', () => {
    for (const passing of [(s: KeymapStack) => { s.cascaded(); }, (s: KeymapStack) => { s.inputSeen(true); }]) {
      const s = createKeymapStack();
      s.push('held', 'Held', { heldBy: 'g1' });
      s.push('tapped', 'Tapped');
      s.batch(() => {
        passing(s);
        s.push('other', 'Other');
      });
      expect(ids(s)).toEqual(['held', 'other']);
      expect(s.open()[0]!.usedWhileHeld).toBe(true);
    }
  });

  it('closes once-levels down to the innermost held one', () => {
    const s = createKeymapStack();
    s.push('outer', 'Outer', { heldBy: 'g1' });
    s.push('inner', 'Inner');
    s.batch(() => s.inputSeen());
    expect(ids(s)).toEqual(['outer']);
  });

  it('releasing a held level closes the levels above it', () => {
    const s = createKeymapStack();
    s.push('outer', 'Outer', { heldBy: 'g1' });
    s.batch(() => s.inputSeen());
    s.push('inner', 'Inner');
    s.release('g1');
    expect(ids(s)).toEqual([]);
  });

  it('Escape closes one level', () => {
    const s = createKeymapStack();
    s.push('outer', 'Outer');
    s.push('inner', 'Inner');
    s.batch(() => s.closeInnermost());
    expect(ids(s)).toEqual(['outer']);
  });

  it('counts an Escape that closes a level above a held one as input for it, so its release closes it', () => {
    const s = createKeymapStack();
    s.batch(() => s.push('a', 'A', { heldBy: 'g1' }));
    s.push('b', 'B');
    s.batch(() => s.closeInnermost());
    expect(ids(s)).toEqual(['a']);
    expect(s.innermost()?.usedWhileHeld).toBe(true);
    s.release('g1');
    expect(ids(s)).toEqual([]);
  });

  it('closeAll empties the stack and notifies once', () => {
    const s = createKeymapStack();
    s.push('a', 'A');
    s.push('b', 'B', { heldBy: 'g1' });
    const fn = vi.fn();
    s.subscribe(fn);
    s.closeAll();
    expect(ids(s)).toEqual([]);
    expect(fn).toHaveBeenCalledOnce();
  });

  it('bumps its version on every change', () => {
    const s = createKeymapStack();
    const v0 = s.getVersion();
    s.push('a', 'A');
    expect(s.getVersion()).toBeGreaterThan(v0);
  });

  it('remembers a cascade for the rest of the input', () => {
    const s = createKeymapStack();
    s.push('a', 'A');
    s.batch(() => {
      s.cascaded();
      expect(s.verdict()).toBe('cascaded');
    });
    expect(ids(s)).toEqual([]);
  });

  it('starts a keymap over when its leader opens it again, rather than stacking a copy', () => {
    const s = createKeymapStack();
    s.push('loupe', 'Loupe');
    s.batch(() => {
      s.cascaded();
      s.push('loupe', 'Loupe', { heldBy: 'g1' });
    });
    expect(s.open().map((k) => [k.id, k.heldBy ?? null])).toEqual([['loupe', 'g1']]);
  });

  it('releasing a used nested leader also closes the tapped keymap it was opened from', () => {
    const s = createKeymapStack();
    s.push('outer', 'Outer');
    s.batch(() => s.push('inner', 'Inner', { heldBy: 'g2' }));
    s.batch(() => s.inputSeen());
    s.release('g2');
    expect(ids(s)).toEqual([]);
  });

  it('shows input that arrived while a leader was held, and says so', () => {
    const s = createKeymapStack();
    s.push('a', 'A', { heldBy: 'g1' });
    const fn = vi.fn();
    s.subscribe(fn);
    s.inputSeen();
    expect(s.innermost()?.usedWhileHeld).toBe(true);
    expect(fn).toHaveBeenCalledTimes(1);
    s.push('b', 'B', { heldBy: 'g2' });
    s.swallowed();
    expect(s.open().map((k) => k.usedWhileHeld)).toEqual([true, true]);
    s.inputSeen();
    expect(fn).toHaveBeenCalledTimes(3);
  });
  it('counts the input that opens a level above a held one as input for the held one', () => {
    const s = createKeymapStack();
    s.batch(() => { s.push('hold', 'Hold'); s.holdOpened('g1'); });
    s.batch(() => { s.push('tap', 'Tap'); s.inputSeen(); });
    expect(s.open().map((k) => k.usedWhileHeld)).toEqual([true, false]);
    s.release('g1');
    expect(ids(s)).toEqual([]);
  });

  it('lets go of every level one leader opened when it comes up unused', () => {
    const s = createKeymapStack();
    s.batch(() => { s.push('a', 'A'); s.push('b', 'B'); s.holdOpened('key:KeyG'); });
    s.release('key:KeyG');
    expect(s.open().map((k) => k.heldBy)).toEqual([undefined, undefined]);
  });

  it('applies a close a subscriber queues while the end of an input applies its own', () => {
    const s = createKeymapStack();
    s.push('outer', 'Outer');
    s.push('inner', 'Inner');
    let once = true;
    s.subscribe(() => { if (once) { once = false; s.closeInnermost(); } });
    s.batch(() => s.closeInnermost());
    expect(ids(s)).toEqual([]);
  });

  it('closes the level that was innermost when asked, keeping one opened later in the input', () => {
    const s = createKeymapStack();
    s.push('a', 'A');
    s.batch(() => { s.closeInnermost(); s.push('b', 'B'); });
    expect(ids(s)).toEqual(['b']);
  });

  it('closes two levels for two closes in one input', () => {
    const s = createKeymapStack();
    for (const id of ['a', 'b', 'c']) s.push(id, id);
    s.batch(() => { s.closeInnermost(); s.closeInnermost(); });
    expect(ids(s)).toEqual(['a']);
  });

  it('leaves a keymap that started over after the close was asked for', () => {
    const s = createKeymapStack();
    s.push('a', 'A');
    s.batch(() => { s.closeInnermost(); s.push('a', 'A'); });
    expect(ids(s)).toEqual(['a']);
  });

  it('drops the closes still queued when a subscriber calls closeAll while they apply', () => {
    const s = createKeymapStack();
    s.push('a', 'A');
    s.push('b', 'B');
    let once = true;
    s.subscribe(() => {
      if (!once) return;
      once = false;
      s.closeAll();
      s.push('c', 'C');
    });
    s.batch(() => { s.closeInnermost(); s.inputSeen(); s.closeInnermost(); });
    expect(ids(s)).toEqual(['c']);
  });

  it('holds only what the last input opened, not a level opened outside one since', () => {
    const s = createKeymapStack();
    s.batch(() => {});
    s.push('toolbar', 'Toolbar');
    expect(s.holdOpened('key:KeyG')).toBe(false);
    expect(s.innermost()?.heldBy).toBeUndefined();
  });
});


describe('createFollowingKeymapStack', () => {
  it('closes an uninstalled level and its descendants at the end of the current input', () => {
    const stack = createFollowingKeymapStack();
    const installed: InstalledKeymaps = new Map([['parent', { eligibility: { keymap: true } }]]);
    stack.follow(installed);
    stack.push('local', 'Local');
    stack.push('parent', 'Parent');
    stack.push('child', 'Child');
    const changed = vi.fn();
    stack.subscribe(changed);
    stack.batch(() => {
      stack.follow(new Map());
      expect(ids(stack)).toEqual(['local', 'parent', 'child']);
    });
    expect(ids(stack)).toEqual(['local']);
    expect(changed).toHaveBeenCalledOnce();
  });

  it('keeps an open level when an entry is replaced under the same id', () => {
    const stack = createFollowingKeymapStack();
    const entry = { eligibility: { keymap: true as const } };
    stack.follow(new Map([['parent', entry]]));
    stack.push('parent', 'Parent');
    stack.follow(new Map([['parent', { ...entry, presentation: { label: 'Updated' } }]]));
    expect(stack.innermost()).toMatchObject({ id: 'parent', label: 'Updated' });
  });
});
