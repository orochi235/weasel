import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { slotOf, swapFollowing, swapsCrossed, type TrialSwapper } from './routeSwaps';
import {
  crossesInPlace,
  flushRouteParams,
  readRoute,
  readRouteEntry,
  readRouteParams,
  replaceRouteParams,
  type RouteEntry,
  setRoute,
  swapInPlace,
  swapToRoute,
  useRoute,
  useRouteRewrite,
} from './useRoute';

afterEach(() => {
  flushRouteParams();
  vi.useRealTimers();
  vi.restoreAllMocks();
  history.replaceState(null, '', '/');
  document.querySelector('base[data-test]')?.remove();
});

describe('readRoute', () => {
  it('reads the story id from a #/<id> hash', () => {
    history.replaceState(null, '', '/#/kit-button--primary');
    expect(readRoute()).toBe('kit-button--primary');
  });

  it('is null for a hash in any other form', () => {
    history.replaceState(null, '', '/#kit-button--primary');
    expect(readRoute()).toBeNull();
    history.replaceState(null, '', '/#/');
    expect(readRoute()).toBeNull();
  });
});

describe('replaceRouteParams', () => {
  it('rewrites the params in place, keeping the story and the history entry', () => {
    history.replaceState({ forgeRoute: { step: 3, inPlace: false } }, '', '/#/a?t=1');
    const entries = history.length;
    replaceRouteParams((params) => ({ ...params, label: 'Go' }));
    flushRouteParams();
    expect(location.hash).toBe('#/a?t=1&label=Go');
    expect(readRouteParams()).toEqual({ t: '1', label: 'Go' });
    expect(readRoute()).toBe('a');
    expect(history.length).toBe(entries);
    expect(history.state).toEqual({ forgeRoute: { step: 3, inPlace: false } });
  });

  it('does nothing when no story is named', () => {
    history.replaceState(null, '', '/#elsewhere');
    replaceRouteParams(() => ({ label: 'Go' }));
    expect(location.hash).toBe('#elsewhere');
  });
});

describe('useRoute', () => {
  it('follows the hash as it changes', async () => {
    history.replaceState(null, '', '/#/a');
    const { result } = renderHook(() => useRoute());
    expect(result.current[0]).toBe('a');
    act(() => {
      location.hash = '#/b';
    });
    await waitFor(() => expect(result.current[0]).toBe('b'));
  });

  it('sets the hash to a new id', async () => {
    const { result } = renderHook(() => useRoute());
    expect(result.current[0]).toBeNull();
    act(() => result.current[1]('kit-button--ghost'));
    expect(location.hash).toBe('#/kit-button--ghost');
    await waitFor(() => expect(result.current[0]).toBe('kit-button--ghost'));
  });

  it('keeps the params when the id is already current, and drops them for another id', () => {
    history.replaceState(null, '', '/#/a?label=Go&t=1');
    const { result } = renderHook(() => useRoute());
    act(() => result.current[1]('a'));
    expect(location.hash).toBe('#/a?label=Go&t=1');
    act(() => result.current[1]('b'));
    expect(location.hash).toBe('#/b');
  });

  it('replaces the entry rather than adding one when the id is already current', () => {
    history.replaceState(null, '', '/#/a');
    const replace = vi.spyOn(history, 'replaceState');
    const { result } = renderHook(() => useRoute());
    act(() => result.current[1]('a'));
    expect(replace).toHaveBeenCalledWith(expect.anything(), '', `${location.origin}/#/a`);
    expect(location.hash).toBe('#/a');
  });
});

describe('setRoute', () => {
  it('keeps the params of the story the URL already names', () => {
    history.replaceState({ forgeRoute: { step: 2, inPlace: false } }, '', '/#/x?knob=1');
    const entries = history.length;
    setRoute('x');
    expect(location.hash).toBe('#/x?knob=1');
    expect(history.length).toBe(entries);
  });

  it('writes a fresh in-place entry when another trial is swapped to the story the URL names', () => {
    history.replaceState({ forgeRoute: { step: 2, inPlace: false } }, '', '/#/x?knob=1');
    const entries = history.length;
    setRoute('x', { inPlace: true });
    expect(location.hash).toBe('#/x');
    expect(history.length).toBe(entries + 1);
    expect(readRouteEntry()).toEqual({ step: 3, inPlace: true });
  });

  it('sees a jump between two entries cross an in-place swap that lies between them', () => {
    history.replaceState(null, '', '/#/a');
    setRoute('b');
    const start = readRouteEntry();
    setRoute('c', { inPlace: true });
    setRoute('d');
    expect(crossesInPlace(readRouteEntry(), start)).toBe(true);
    expect(crossesInPlace(start, readRouteEntry())).toBe(true);
  });
});

describe('route writes', () => {
  it('writes a burst of param changes to the URL once, reading each at once', () => {
    vi.useFakeTimers();
    history.replaceState({ forgeRoute: { step: 1, inPlace: false } }, '', '/#/a');
    const replace = vi.spyOn(history, 'replaceState');
    for (let i = 0; i < 200; i++) {
      replaceRouteParams((params) => ({ ...params, n: String(i) }));
      expect(readRouteParams()).toEqual({ n: String(i) });
    }
    expect(replace).not.toHaveBeenCalled();
    vi.advanceTimersByTime(250);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(location.hash).toBe('#/a?n=199');
    expect(history.state).toEqual({ forgeRoute: { step: 1, inPlace: false } });
  });

  it('lets two writers build on each other’s waiting params', () => {
    vi.useFakeTimers();
    history.replaceState(null, '', '/#/a');
    replaceRouteParams((params) => ({ ...params, knob: '1' }));
    replaceRouteParams((params) => ({ ...params, t: '2' }));
    vi.advanceTimersByTime(250);
    expect(location.hash).toBe('#/a?knob=1&t=2');
  });

  it('survives a browser that refuses the write', () => {
    vi.useFakeTimers();
    history.replaceState(null, '', '/#/a');
    vi.spyOn(history, 'replaceState').mockImplementation(() => {
      throw new DOMException('Attempt to use history.replaceState() more than 100 times per 10 seconds', 'SecurityError');
    });
    replaceRouteParams(() => ({ knob: '1' }));
    expect(() => vi.advanceTimersByTime(250)).not.toThrow();
    expect(() => setRoute('a', { trial: 't1' })).not.toThrow();
    expect(location.hash).toBe('#/a');
  });

  it('writes waiting params to the entry they were made for when another story is named', () => {
    vi.useFakeTimers();
    history.replaceState(null, '', '/#/a');
    replaceRouteParams(() => ({ knob: '1' }));
    setRoute('b');
    expect(location.hash).toBe('#/b');
    vi.advanceTimersByTime(250);
    expect(location.hash).toBe('#/b');
    expect(readRouteParams()).toEqual({});
  });

  it('drops waiting params when the hash changes under them', () => {
    vi.useFakeTimers();
    history.replaceState(null, '', '/#/a');
    replaceRouteParams(() => ({ knob: '1' }));
    history.replaceState(null, '', '/#/c');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    vi.advanceTimersByTime(250);
    expect(location.hash).toBe('#/c');
    expect(readRouteParams()).toEqual({});
  });

  it('keeps params the browser left an entry with, and writes them once it is back at that entry', () => {
    vi.useFakeTimers();
    history.replaceState(null, '', '/#/a');
    setRoute('b');
    const b = readRouteEntry();
    const at = (step: number, hash: string) => {
      history.replaceState({ forgeRoute: { ...b, step } }, '', hash);
      window.dispatchEvent(new PopStateEvent('popstate'));
    };
    const leaveB = () => {
      at(b.step, '#/b');
      replaceRouteParams(() => ({ knob: '1' }));
      at(b.step - 1, '#/b');
    };
    leaveB();
    vi.advanceTimersByTime(250);
    expect(location.hash).toBe('#/b');
    expect(readRouteParams()).toEqual({});
    at(b.step, '#/b');
    readRouteEntry();
    expect(location.hash).toBe('#/b?knob=1');

    // An entry whose hash is no longer the one they were made over keeps its own.
    leaveB();
    at(b.step, '#/b?knob=2');
    readRouteEntry();
    expect(location.hash).toBe('#/b?knob=2');

    // A new entry made after leaving replaces the one they were for.
    leaveB();
    setRoute('c');
    at(b.step, '#/b');
    readRouteEntry();
    expect(location.hash).toBe('#/b');
  });

  it('keeps one entry through every read while the browser refuses to stamp it', () => {
    vi.useFakeTimers();
    history.replaceState({ forgeRoute: { step: 4, inPlace: false } }, '', '/#/a');
    readRouteEntry();
    history.pushState(null, '', '#/b');
    const refuse = vi.spyOn(history, 'replaceState').mockImplementation(() => {
      throw new DOMException('too many calls', 'SecurityError');
    });
    replaceRouteParams(() => ({ knob: '1' }));
    replaceRouteParams((params) => ({ ...params, t: '2' }));
    expect(readRouteEntry().step).toBe(5);
    expect(readRouteParams()).toEqual({ knob: '1', t: '2' });
    refuse.mockRestore();
    vi.advanceTimersByTime(250);
    expect(location.hash).toBe('#/b?knob=1&t=2');
    expect(readRouteEntry().step).toBe(5);
  });

  it('keeps the page’s own address under a <base> element', () => {
    history.replaceState(null, '', '/page?x=1#/a');
    const base = document.createElement('base');
    base.href = '/assets/';
    base.dataset.test = '';
    document.head.append(base);
    replaceRouteParams(() => ({ knob: '1' }));
    flushRouteParams();
    setRoute('a', { trial: 't1' });
    setRoute('a', { inPlace: true });
    expect(location.pathname).toBe('/page');
    expect(location.search).toBe('?x=1');
    expect(location.hash).toBe('#/a');
  });
});

describe('history steps', () => {
  /** A lab of trials whose swaps mint a new id, as labkit's do. */
  function fakeLab(stories: Record<string, string>): TrialSwapper & { idOf: (story: string) => string } {
    let n = 0;
    const trials = Object.entries(stories).map(([id, instrumentName]) => ({ id, instrumentName }));
    return {
      get trials() {
        return trials as unknown as TrialSwapper['trials'];
      },
      swapTrial: (id, to) => {
        const trial = trials.find((t) => t.id === id);
        if (!trial) return null;
        Object.assign(trial, { id: `${id}.${++n}`, instrumentName: to });
        return trial.id;
      },
      idOf: (story) => trials.find((t) => t.instrumentName === story)!.id,
    };
  }

  it('numbers an entry forge did not write after the last one seen, and records the swap that opens it', () => {
    history.replaceState(null, '', '/#/a');
    const lab = fakeLab({ t1: 'a', t2: 'z' });
    const a = readRouteEntry();
    swapInPlace(lab, 't1', 'b');
    const b = readRouteEntry();
    history.pushState(null, '', '#/c');
    const c = readRouteEntry();
    expect(c.step).toBe(b.step + 1);
    expect(c.swaps).toBe(b.swaps);
    // The typed link opens C in T1, as RouteOpener does.
    swapToRoute(lab, { id: lab.idOf('b'), story: 'b' }, 'c');
    expect(readRouteEntry()).toMatchObject({ step: c.step, inPlace: true, swaps: b.swaps! + 1 });
    swapInPlace(lab, lab.idOf('c'), 'd');
    const d = readRouteEntry();
    expect(d.step).toBe(c.step + 1);
    expect(swapsCrossed(d, c)?.map(({ swap, undo }) => [swap.from, swap.to, undo])).toEqual([['c', 'd', true]]);
    expect(swapsCrossed(c, b)?.map(({ swap, undo }) => [swap.from, swap.to, undo])).toEqual([['b', 'c', true]]);
    // Opened again on the way back, for an entry the browser already had, it records nothing.
    history.replaceState({ forgeRoute: b }, '', formatHash('b'));
    readRouteEntry();
    swapToRoute(lab, { id: lab.idOf('d'), story: 'd' }, 'b');
    expect(readRouteEntry()).toEqual(b);
    expect(swapsCrossed(b, a)?.map(({ swap, undo }) => [swap.from, swap.to, undo])).toEqual([['a', 'b', true]]);
  });

  it('leaves the current entry and the recorded swaps alone when the browser refuses a new entry for the same story', () => {
    history.replaceState(null, '', '/#/a');
    const lab = fakeLab({ t1: 'a', t2: 'x' });
    const a = readRouteEntry();
    swapInPlace(lab, 't1', 'b');
    const b = readRouteEntry();
    const push = vi.spyOn(history, 'pushState').mockImplementation(() => {
      throw new DOMException('too many calls', 'SecurityError');
    });
    const heard = vi.fn();
    renderHook(() => useRouteRewrite(heard));
    swapInPlace(lab, 't2', 'b');
    push.mockRestore();
    expect(lab.trials.map((trial) => trial.instrumentName)).toEqual(['b', 'b']);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(readRouteEntry()).toEqual(b);
    expect(slotOf(lab.trials[1]!.id)).toBeUndefined();
    expect(swapsCrossed(a, { step: b.step + 1 })?.map(({ swap }) => [swap.from, swap.to])).toEqual([['a', 'b']]);
  });

  it('drops the records of entries a typed link replaced, and the slots only they held', () => {
    history.replaceState(null, '', '/#/a');
    const lab = fakeLab({ t1: 'a', t2: 'x' });
    readRouteEntry();
    swapInPlace(lab, 't1', 'b');
    const b = readRouteEntry();
    swapInPlace(lab, 't2', 'c');
    const c = readRouteEntry();
    const [kept, held] = [lab.idOf('b'), lab.idOf('c')];
    expect(slotOf(held)).toBeDefined();
    // Back to B, then a typed link: the browser drops C's entry.
    history.pushState({ forgeRoute: b }, '', formatHash('b'));
    readRouteEntry();
    history.pushState(null, '', '#/e');
    const e = readRouteEntry();
    expect(e.step).toBe(c.step);
    expect(swapsCrossed(b, { step: c.step + 5, inPlace: false } as RouteEntry)).toBeNull();
    expect(slotOf(held)).toBeUndefined();
    expect(slotOf(kept)).toBeDefined();
  });

  it('gives a trial no slot for a swap that records nothing', () => {
    const lab = fakeLab({ t9: 'a' });
    const next = swapFollowing(lab, 't9', 'b');
    expect(next).not.toBeNull();
    expect(slotOf(next!)).toBeUndefined();
  });
});

const formatHash = (story: string): string => `#/${story}`;
