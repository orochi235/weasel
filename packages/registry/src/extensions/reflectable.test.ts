import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createReflectable, createValuesReader, type Reflection } from './reflectable';

/** These stack registrants on purpose; the clash warning has its own tests below. */
function muteClashWarnings(): void {
  beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });
}

describe('createReflectable', () => {
  muteClashWarnings();
  it('answers get/has for what was set, and lists entries in first-registration order', () => {
    const r = createReflectable<number>();
    r.set('b', 2);
    r.set('a', 1);
    expect(r.get('a')).toBe(1);
    expect(r.has('b')).toBe(true);
    expect(r.has('c')).toBe(false);
    expect(r.entries().map((e) => [e.key, e.value])).toEqual([['b', 2], ['a', 1]]);
  });

  it('set replaces the live value in place, keeping the key position and recording no conflict', () => {
    const r = createReflectable<number>();
    r.set('a', 1);
    r.set('b', 2);
    r.set('a', 3);
    expect(r.entries().map((e) => [e.key, e.value, e.shadowed.length])).toEqual([['a', 3, 0], ['b', 2, 0]]);
  });

  it('push stacks registrants, newest live, and reports the displaced ones as shadowed', () => {
    const r = createReflectable<string>();
    r.push('k', 'first', { source: 'kit' });
    r.push('k', 'second', { source: 'app' });
    const [entry] = r.entries();
    expect(entry).toMatchObject({ key: 'k', value: 'second', source: 'app' });
    expect(entry!.shadowed).toEqual([{ value: 'first', source: 'kit' }]);
  });

  it('releasing the live registrant uncovers the one it displaced', () => {
    const r = createReflectable<string>();
    r.push('k', 'base');
    const release = r.push('k', 'override');
    release();
    expect(r.get('k')).toBe('base');
    expect(r.entries()[0]!.shadowed).toEqual([]);
  });

  it('releasing a displaced registrant removes only it, leaving the live one alone', () => {
    const r = createReflectable<string>();
    r.push('k', 'a');
    const releaseB = r.push('k', 'b');
    r.push('k', 'c');
    releaseB();
    expect(r.get('k')).toBe('c');
    expect(r.entries()[0]!.shadowed.map((s) => s.value)).toEqual(['a']);
  });

  it('removes the key once its last registrant is released, and a second release is a no-op', () => {
    const r = createReflectable<string>();
    const release = r.push('k', 'only');
    release();
    release();
    expect(r.has('k')).toBe(false);
    expect(r.entries()).toEqual([]);
  });

  it('a release outliving a set that replaced its value does nothing', () => {
    const r = createReflectable<string>();
    const release = r.push('k', 'pushed');
    r.set('k', 'replaced');
    release();
    expect(r.get('k')).toBe('replaced');
  });

  it('reports the live registrant by identity, the same object it shows as shadowed once displaced', () => {
    const r = createReflectable<string>();
    r.push('k', 'first', { source: 'kit' });
    const { live } = r.entries()[0]!;
    expect(live).toEqual({ value: 'first', source: 'kit' });
    expect(Object.isFrozen(live)).toBe(true);
    r.bump();
    expect(r.entries()[0]!.live).toBe(live);
    r.push('k', 'second');
    expect(r.entries()[0]!.shadowed[0]).toBe(live);
  });

  it('release removes exactly the registrant it is handed, live or shadowed', () => {
    const r = createReflectable<string>();
    r.push('k', 'a');
    r.push('k', 'b');
    r.push('k', 'c');
    const [entry] = r.entries();
    expect(r.release('k', entry!.shadowed[0]!)).toBe(true);
    expect(r.entries()[0]!.shadowed.map((s) => s.value)).toEqual(['b']);
    expect(r.release('k', entry!.live)).toBe(true);
    expect(r.get('k')).toBe('b');
    expect(r.release('k', r.entries()[0]!.live)).toBe(true);
    expect(r.has('k')).toBe(false);
  });

  it('release takes a registrant written by set', () => {
    const r = createReflectable<string>();
    r.push('k', 'pushed');
    r.push('k', 'over');
    r.set('k', 'replaced');
    expect(r.release('k', r.entries()[0]!.live)).toBe(true);
    expect(r.get('k')).toBe('pushed');
  });

  it('release and the closure push returned agree: either one makes the other a no-op', () => {
    const r = createReflectable<string>();
    const listener = vi.fn();
    const releaseA = r.push('k', 'a');
    const releaseB = r.push('k', 'b');
    const { live, shadowed } = r.entries()[0]!;
    r.subscribe(listener);
    expect(r.release('k', live)).toBe(true);
    releaseB();
    releaseA();
    expect(r.release('k', shadowed[0]!)).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(r.has('k')).toBe(false);
  });

  it('release refuses a registrant that is not under that key, and notifies nobody', () => {
    const r = createReflectable<string>();
    r.push('a', 'same', { source: 'kit' });
    r.push('b', 'same', { source: 'kit' });
    const [a] = r.entries();
    const listener = vi.fn();
    r.subscribe(listener);
    expect(r.release('b', a!.live)).toBe(false);
    expect(r.release('missing', a!.live)).toBe(false);
    expect(r.release('a', { value: 'same', source: 'kit' })).toBe(false);
    expect(listener).not.toHaveBeenCalled();
    expect(r.has('a') && r.has('b')).toBe(true);
  });

  it('keeps release off the read-only view', () => {
    expect('release' in createReflectable<number>().reflection).toBe(false);
  });

  it('delete drops every registrant of a key; clear drops every key', () => {
    const r = createReflectable<number>();
    r.push('a', 1);
    r.push('a', 2);
    r.set('b', 3);
    expect(r.delete('a')).toBe(true);
    expect(r.delete('a')).toBe(false);
    expect(r.has('a')).toBe(false);
    r.clear();
    expect(r.entries()).toEqual([]);
  });

  it('bumps the version and notifies subscribers on every change, and not on a read', () => {
    const r = createReflectable<number>();
    const listener = vi.fn();
    const unsubscribe = r.subscribe(listener);
    const v0 = r.getVersion();
    const release = r.push('a', 1);
    release();
    r.set('a', 2);
    r.bump();
    r.get('a');
    r.entries();
    expect(listener).toHaveBeenCalledTimes(4);
    expect(r.getVersion()).toBe(v0 + 4);
    unsubscribe();
    r.set('b', 1);
    expect(listener).toHaveBeenCalledTimes(4);
  });

  it('does not notify for a delete, clear or release that changed nothing', () => {
    const r = createReflectable<number>();
    const listener = vi.fn();
    r.subscribe(listener);
    r.delete('missing');
    r.clear();
    expect(listener).not.toHaveBeenCalled();
  });

  it('hands back the same entries array until something changes — a stable useSyncExternalStore snapshot', () => {
    const r = createReflectable<number>();
    r.set('a', 1);
    const first = r.entries();
    expect(r.entries()).toBe(first);
    expect(Object.isFrozen(first)).toBe(true);
    r.bump();
    expect(r.entries()).not.toBe(first);
  });

  it('keeps notifying the rest when one subscriber throws', () => {
    const r = createReflectable<number>();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const after = vi.fn();
    r.subscribe(() => { throw new Error('boom'); });
    r.subscribe(after);
    r.set('a', 1);
    expect(after).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('exposes a read-only view that tracks the owner', () => {
    const r = createReflectable<number>();
    const view: Reflection<number> = r.reflection;
    r.set('a', 1);
    expect(view.get('a')).toBe(1);
    expect(view.entries()).toBe(r.entries());
    expect(view.getVersion()).toBe(r.getVersion());
    expect('set' in view).toBe(false);
  });

  it('accepts non-string keys', () => {
    const r = createReflectable<string, object>();
    const k = {};
    r.set(k, 'v');
    expect(r.get(k)).toBe('v');
  });
  it('push with a rank stays under higher-ranked registrants that came before it', () => {
    const r = createReflectable<string>();
    r.push('k', 'override', { rank: 1, source: 'app' });
    r.push('k', 'table-a');
    const releaseB = r.push('k', 'table-b');
    const [entry] = r.entries();
    expect(entry).toMatchObject({ value: 'override', source: 'app' });
    expect(entry!.live.rank).toBe(1);
    expect(entry!.shadowed.map((s) => s.value)).toEqual(['table-a', 'table-b']);
    r.release('k', entry!.live);
    expect(r.get('k')).toBe('table-b');
    releaseB();
    expect(r.get('k')).toBe('table-a');
  });

  it('the release set returns removes its registrant, and does nothing once a later set replaced it', () => {
    const r = createReflectable<string>();
    const first = r.set('k', 'a');
    const second = r.set('k', 'b');
    first();
    expect(r.get('k')).toBe('b');
    second();
    expect(r.has('k')).toBe(false);
  });

  it('batch announces everything it changed as one change, and nothing when it changed nothing', () => {
    const r = createReflectable<number>();
    const listener = vi.fn();
    r.subscribe(listener);
    const before = r.getVersion();
    const out = r.batch(() => {
      r.set('a', 1);
      r.batch(() => r.push('b', 2));
      expect(listener).not.toHaveBeenCalled();
      expect(r.get('b')).toBe(2);
      expect(r.entries().map((e) => e.key)).toEqual(['a', 'b']);
      return 'done';
    });
    expect(out).toBe('done');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(r.getVersion()).toBe(before + 1);
    r.batch(() => {});
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('tells a listener that writes of its write before the write returns, so a derived cache reads it back', () => {
    const r = createReflectable<number>();
    let derived: number | undefined;
    r.subscribe(() => { derived = r.get('a'); });
    const read: unknown[] = [];
    r.subscribe(() => {
      if (r.get('a') !== 1) return;
      const before = r.getVersion();
      r.set('a', 2);
      read.push(derived, r.getVersion() > before);
    });
    r.set('a', 1);
    expect(read).toEqual([2, true]);
  });

  it('batch still announces when its callback throws', () => {
    const r = createReflectable<number>();
    const listener = vi.fn();
    r.subscribe(listener);
    expect(() => r.batch(() => { r.set('a', 1); throw new Error('x'); })).toThrow('x');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('createReflectable replace', () => {
  it('changes a buried registrant where it stands, keeping its source, rank and fallback mark', () => {
    const r = createReflectable<string>({ layered: true });
    const releaseOld = r.push('k', 'a', { source: 'kit', rank: -1, fallback: true });
    const [old] = r.stack('k');
    r.push('k', 'b');
    const next = r.replace('k', old!, 'a2');
    expect(r.stack('k')).toEqual([{ value: 'a2', source: 'kit', rank: -1, fallback: true }, { value: 'b', source: undefined }]);
    expect(r.stack('k')[0]).toBe(next);
    expect(r.get('k')).toBe('b');
    releaseOld();
    expect(r.stack('k')).toHaveLength(2);
    expect(r.release('k', next!)).toBe(true);
    expect(r.stack('k').map((x) => x.value)).toEqual(['b']);
  });

  it('answers undefined, telling no one, for a registrant that is gone or under another key', () => {
    const r = createReflectable<string>();
    const release = r.push('k', 'a');
    r.push('other', 'z');
    const [mine] = r.stack('k');
    const heard = vi.fn();
    r.subscribe(heard);
    expect(r.replace('other', mine!, 'b')).toBeUndefined();
    release();
    heard.mockClear();
    expect(r.replace('k', mine!, 'b')).toBeUndefined();
    expect(r.has('k')).toBe(false);
    expect(heard).not.toHaveBeenCalled();
  });
});

describe('createReflectable stack', () => {
  muteClashWarnings();
  it('hands back a key\'s registrants live last, the same frozen array until that key changes', () => {
    const r = createReflectable<string>();
    expect(r.stack('k')).toEqual([]);
    r.push('k', 'top', { rank: 1 });
    r.push('k', 'a');
    r.push('k', 'b');
    const stack = r.stack('k');
    expect(stack.map((s) => s.value)).toEqual(['a', 'b', 'top']);
    expect(Object.isFrozen(stack)).toBe(true);
    const { live, shadowed } = r.entries()[0]!;
    expect(stack).toEqual([...shadowed, live]);
    r.push('other', 'x');
    expect(r.stack('k')).toBe(stack);
    r.release('k', stack[0]!);
    expect(r.stack('k').map((s) => s.value)).toEqual(['b', 'top']);
    expect(stack.map((s) => s.value)).toEqual(['a', 'b', 'top']);
  });

  it('follows set and delete', () => {
    const r = createReflectable<string>();
    r.push('k', 'a');
    r.set('k', 'b');
    expect(r.stack('k').map((s) => s.value)).toEqual(['b']);
    r.delete('k');
    expect(r.stack('k')).toEqual([]);
  });
});

describe('createReflectable holdPlace', () => {
  it('without it, a key released and pushed again moves to the end', () => {
    const r = createReflectable<string>();
    const off = r.push('a', '1');
    r.push('b', '2');
    off();
    r.push('a', '3');
    expect(r.entries().map((e) => e.key)).toEqual(['b', 'a']);
  });

  it('keeps an emptied key\'s place for a push in the same tick, reading it as absent meanwhile', () => {
    const r = createReflectable<string>({ holdPlace: true });
    const off = r.push('a', '1');
    r.push('b', '2');
    off();
    expect(r.has('a')).toBe(false);
    expect(r.get('a')).toBeUndefined();
    expect(r.stack('a')).toEqual([]);
    expect(r.entries().map((e) => e.key)).toEqual(['b']);
    r.push('a', '3');
    expect(r.entries().map((e) => [e.key, e.value])).toEqual([['a', '3'], ['b', '2']]);
  });

  it('gives the place up once the tick ends', async () => {
    const r = createReflectable<string>({ holdPlace: true });
    const off = r.push('a', '1');
    r.push('b', '2');
    off();
    await Promise.resolve();
    r.push('a', '3');
    expect(r.entries().map((e) => e.key)).toEqual(['b', 'a']);
  });

  it('does not count a held place as a change for delete or clear', () => {
    const r = createReflectable<string>({ holdPlace: true });
    r.push('a', '1')();
    const listener = vi.fn();
    r.subscribe(listener);
    expect(r.delete('a')).toBe(false);
    r.push('b', '2')();
    listener.mockClear();
    r.clear();
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('createReflectable set and rank', () => {
  it('keeps the replaced registrant\'s rank, so a later lower-rank push stays under it', () => {
    const r = createReflectable<string>();
    r.push('k', 'a', { rank: 5 });
    r.push('k', 'b', { rank: 10 });
    r.set('k', 'c');
    expect(r.stack('k').at(-1)).toMatchObject({ value: 'c', rank: 10 });
    r.push('k', 'd', { rank: 3 });
    expect(r.get('k')).toBe('c');
    expect(r.stack('k').map((s) => s.value)).toEqual(['d', 'a', 'c']);
  });
});

describe('createReflectable clash warning', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });
  const spyWarn = () => vi.spyOn(console, 'warn').mockImplementation(() => {});

  it('warns once, naming the key and both sources, when a push meets a same-rank registrant', () => {
    const warn = spyWarn();
    const r = createReflectable<string>();
    r.push('k', 'a', { source: 'one' });
    r.push('k', 'b', { source: 'two' });
    r.push('k', 'c', { source: 'two' });
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0]![0]).toMatch(/"two" registered "k" over "one"/);
    expect(warn.mock.calls[0]![0]).toMatch(/The newer one is live/);
    r.push('k', 'd', { source: 'two' });
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('is silent over a fallback, at a higher rank, and on set', () => {
    const warn = spyWarn();
    const r = createReflectable<string>();
    r.push('k', 'kit', { source: 'kit', fallback: true });
    r.push('k', 'app', { source: 'app' });
    r.push('k', 'override', { source: 'app', rank: 1 });
    r.set('k', 'newer');
    r.set('k', 'newest');
    expect(warn).not.toHaveBeenCalled();
  });

  it('keeps a fallback a fallback when set replaces it, so a push over it stays silent', () => {
    const warn = spyWarn();
    const r = createReflectable<string>();
    r.push('k', 'kit', { source: 'kit', fallback: true });
    r.set('k', 'kit2', { source: 'kit' });
    expect(r.stack('k').at(-1)?.fallback).toBe(true);
    r.push('k', 'app', { source: 'app' });
    expect(warn).not.toHaveBeenCalled();
  });

  it('puts a fallback pushed after an override beneath it, silently, in either order', () => {
    const warn = spyWarn();
    const early = createReflectable<string>();
    early.push('k', 'kit', { source: 'kit', fallback: true });
    early.push('k', 'app', { source: 'app' });
    const late = createReflectable<string>();
    late.push('k', 'app', { source: 'app' });
    late.push('k', 'kit', { source: 'kit', fallback: true });
    for (const r of [early, late]) {
      expect(r.get('k')).toBe('app');
      expect(r.stack('k').map((s) => s.value)).toEqual(['kit', 'app']);
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it('uncovers a late fallback when the override it slipped under is released', () => {
    const r = createReflectable<string>();
    const releaseApp = r.push('k', 'app', { source: 'app' });
    const releaseKit = r.push('k', 'kit', { source: 'kit', fallback: true });
    releaseApp();
    expect(r.get('k')).toBe('kit');
    releaseKit();
    expect(r.has('k')).toBe(false);
  });

  it('stacks a fallback over the fallbacks already there, and still orders by rank first', () => {
    const r = createReflectable<string>();
    r.push('k', 'high', { rank: 1 });
    r.push('k', 'app');
    r.push('k', 'kit1', { fallback: true });
    r.push('k', 'kit2', { fallback: true });
    r.push('k', 'low', { rank: -1, fallback: true });
    expect(r.stack('k').map((s) => s.value)).toEqual(['low', 'kit1', 'kit2', 'app', 'high']);
  });

  it('is silent when the same value is pushed again under its key', () => {
    const warn = spyWarn();
    const r = createReflectable<string>();
    const value = 'shared';
    r.push('k', value, { source: 'a' });
    r.push('k', value, { source: 'b' });
    expect(warn).not.toHaveBeenCalled();
  });

  it('is silent in a layered registry, where stacking is how a registrant overrides', () => {
    const warn = spyWarn();
    const r = createReflectable<string>({ layered: true });
    r.push('k', 'a', { source: 'one' });
    r.push('k', 'b', { source: 'two' });
    expect(warn).not.toHaveBeenCalled();
    expect(r.stack('k').map((s) => s.value)).toEqual(['a', 'b']);
  });

  it('tells an unnamed registrant apart from one whose source is empty', () => {
    const warn = spyWarn();
    const r = createReflectable<string>();
    r.push('k', 'a');
    r.push('k', 'b', { source: 'x' });
    r.push('k', 'c', { source: '' });
    r.push('k', 'd', { source: 'x' });
    expect(warn.mock.calls.map((c) => c[0] as string).filter((m) => m.startsWith('weasel: "x" registered'))).toHaveLength(2);
  });

  it('keeps a bounded memory of the pairs a held key warned of', () => {
    const warn = spyWarn();
    const r = createReflectable<string>();
    r.push('k', 'base', { source: 'base' });
    for (let i = 0; i < 300; i++) r.push('k', 'o', { source: `plugin-${i}` })();
    warn.mockClear();
    r.push('k', 'o', { source: 'plugin-299' })();
    expect(warn).not.toHaveBeenCalled();
    r.push('k', 'o', { source: 'plugin-0' })();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('warns of a clash under a higher-ranked registrant too', () => {
    const warn = spyWarn();
    const r = createReflectable<string>();
    r.push('k', 'override', { rank: 1 });
    r.push('k', 'a');
    r.push('k', 'b');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).not.toMatch(/newer one is live/);
    expect(warn.mock.calls[0]![0]).toMatch(/under a higher-ranked registrant/);
    expect(r.get('k')).toBe('override');
  });

  it('says every higher-ranked registrant must go before a clashing one goes live', () => {
    const warn = spyWarn();
    const r = createReflectable<string>();
    r.push('k', 'x', { rank: 10 });
    r.push('k', 'y', { rank: 20 });
    r.push('k', 'a');
    r.push('k', 'b');
    expect(warn.mock.calls[0]![0]).toMatch(/under 2 higher-ranked registrants, and goes live once all of them are released/);
  });

  it('is silent outside development', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = spyWarn();
    const r = createReflectable<string>();
    r.push('k', 'a');
    r.push('k', 'b');
    expect(warn).not.toHaveBeenCalled();
  });

  it('is silent on register, release, register, and warns afresh once a released key clashes again', () => {
    const warn = spyWarn();
    const r = createReflectable<string>();
    r.push('k', 'a')();
    const off = r.push('k', 'a');
    expect(warn).not.toHaveBeenCalled();
    r.push('k', 'b')();
    off();
    r.push('k', 'a');
    r.push('k', 'b');
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('leads the warning with the registry\'s name, which its reflection reports', () => {
    const warn = spyWarn();
    const r = createReflectable<string>({ name: 'paint kinds' });
    expect(r.reflection.name).toBe('paint kinds');
    expect(createReflectable<string>().reflection.name).toBeUndefined();
    r.push('k', 'a', { source: 'one' });
    r.push('k', 'b', { source: 'two' });
    expect(warn.mock.calls[0]![0]).toMatch(/^weasel paint kinds: "two" registered "k" over "one"/);
  });

  it('reports which registrants are fallbacks', () => {
    const r = createReflectable<string>();
    r.push('k', 'kit', { source: 'kit', fallback: true });
    expect(r.entries()[0]).toMatchObject({ source: 'kit', fallback: true });
    r.push('k', 'app', { source: 'app' });
    const [entry] = r.entries();
    expect(entry!.fallback).toBeUndefined();
    expect(entry!.shadowed[0]!.fallback).toBe(true);
  });
});

describe('createValuesReader', () => {
  muteClashWarnings();
  it('reads live values in key order, the same array until the entries change', () => {
    const r = createReflectable<number>();
    const values = createValuesReader(r);
    r.set('b', 2);
    r.push('a', 1);
    const first = values();
    expect(first).toEqual([2, 1]);
    expect(values()).toBe(first);
    r.push('a', 3);
    expect(values()).toEqual([2, 3]);
  });
});

describe('shadowed', () => {
  muteClashWarnings();

  it('lists the registrants beneath the live one in stack order, rank before age', () => {
    const r = createReflectable<string>();
    r.push('k', 'A', { rank: 1 });
    r.push('k', 'B');
    r.push('k', 'C', { rank: 2 });
    expect(r.entries()[0]!.shadowed.map((s) => s.value)).toEqual(['B', 'A']);
  });
});

it('keeps the empty stack snapshot after the order reservation expires', async () => {
  const r = createReflectable<string>({ holdPlace: true });
  r.push('a', 'value')();
  const empty = r.stack('a');
  await Promise.resolve();
  expect(r.stack('a')).toBe(empty);
});
