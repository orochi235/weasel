import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubColorScheme, stubReducedMotion } from './stubMatchMedia';

afterEach(() => { vi.unstubAllGlobals(); });

describe('stubMatchMedia', () => {
  it('only delivers changes and removes a one-shot subscription after delivery', () => {
    const set = stubColorScheme('light');
    const list = matchMedia('(prefers-color-scheme: dark)');
    const once = vi.fn();
    const always = vi.fn();
    list.addEventListener('change', once, { once: true });
    list.addEventListener('change', always);
    set('light');
    expect(always).not.toHaveBeenCalled();
    set('dark');
    expect(set.listeners.size).toBe(1);
    set('light');
    expect(once).toHaveBeenCalledOnce();
    expect(always).toHaveBeenCalledTimes(2);
  });

  it('keeps one callback subscribed to two lists apart', () => {
    const set = stubColorScheme('light');
    const seen = vi.fn();
    const light = matchMedia('(prefers-color-scheme: light)');
    const dark = matchMedia('(prefers-color-scheme: dark)');
    light.addEventListener('change', seen);
    dark.addEventListener('change', seen);
    light.removeEventListener('change', seen);
    expect(set.listeners.size).toBe(1);
    set('dark');
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('hands each listener an event carrying the answer of its own list', () => {
    const set = stubColorScheme('light');
    const seen: { matches: boolean; media: string }[] = [];
    const listener = (event: MediaQueryListEvent) => seen.push({ matches: event.matches, media: event.media });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', listener);
    set('dark');
    expect(seen).toEqual([{ matches: true, media: '(prefers-color-scheme: dark)' }]);
  });

  it('tells every list of each change when a listener sets another value', () => {
    const set = stubReducedMotion(false);
    const heard: string[] = [];
    const [first, second] = ['first', 'second'].map((name) => {
      const list = matchMedia('(prefers-reduced-motion: reduce)');
      list.addEventListener('change', (event) => heard.push(`${name} ${event.matches} ${list.matches}`));
      return list;
    });
    first.addEventListener('change', (event) => { if (event.matches) set(false); });
    set(true);
    expect(heard).toEqual(['first true true', 'second true true', 'first false false', 'second false false']);
    expect(second.matches).toBe(false);
  });

  it('tells each list once when a listener sets the same value again', () => {
    const set = stubReducedMotion(false);
    const seen = vi.fn();
    const list = matchMedia('(prefers-reduced-motion: reduce)');
    list.addEventListener('change', () => set(true));
    list.addEventListener('change', seen);
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', seen);
    set(true);
    expect(seen).toHaveBeenCalledTimes(2);
  });

  it('tells lists of a change in the order they were made, not subscribed to', () => {
    const set = stubReducedMotion(false);
    const heard: string[] = [];
    const [first, second] = ['first', 'second'].map((name) => {
      const list = matchMedia('(prefers-reduced-motion: reduce)');
      return { list, listener: () => heard.push(name) };
    });
    second.list.addEventListener('change', second.listener);
    first.list.addEventListener('change', first.listener);
    set(true);
    expect(heard).toEqual(['first', 'second']);
  });

  it('delivers the change to an existing list first subscribed during dispatch', () => {
    const set = stubReducedMotion(false);
    const query = '(prefers-reduced-motion: reduce)';
    const first = matchMedia(query);
    const second = matchMedia(query);
    const heard = vi.fn();
    first.addEventListener('change', () => second.addEventListener('change', heard));
    set(true);
    expect(heard).toHaveBeenCalledOnce();
  });

  it.each(['(prefers-color-scheme:dark)', '( Prefers-Color-Scheme : DARK )'])('answers %s', (query) => {
    const set = stubColorScheme('dark');
    expect(matchMedia(query).matches).toBe(true);
    set('light');
    expect(matchMedia(query).matches).toBe(false);
  });

  it('drops a listener whose abort event another listener stops, and takes it again', () => {
    const set = stubReducedMotion(false);
    const list = matchMedia('(prefers-reduced-motion: reduce)');
    const seen = vi.fn();
    const ac = new AbortController();
    ac.signal.addEventListener('abort', (event) => event.stopImmediatePropagation());
    list.addEventListener('change', seen, { signal: ac.signal });
    ac.abort();
    expect(set.listeners.size).toBe(0);
    list.addEventListener('change', seen, { signal: new AbortController().signal });
    set(true);
    expect(seen).toHaveBeenCalledOnce();
  });

  it('supports the legacy listener methods and `onchange`', () => {
    const set = stubReducedMotion(false);
    const list = matchMedia('(prefers-reduced-motion: reduce)');
    const legacy = vi.fn();
    const property = vi.fn();
    list.addListener(legacy);
    list.onchange = property;
    set(true);
    list.removeListener(legacy);
    list.onchange = null;
    set(false);
    expect(legacy).toHaveBeenCalledOnce();
    expect(property).toHaveBeenCalledOnce();
    expect(set.listeners.size).toBe(0);
  });
});

it.each([
  'not all and (prefers-color-scheme: dark)',
  'not (prefers-color-scheme: dark)',
  '(prefers-color-scheme: light), (prefers-color-scheme: dark) and (max-width: 1px)',
])('evaluates the whole media query %s', (query) => {
  const set = stubColorScheme('dark');
  const list = matchMedia(query);
  expect(list.matches).toBe(false);
  set('light');
  expect(list.matches).toBe(true);
});

it('reports complementary reduced-motion changes', () => {
  const set = stubReducedMotion(false);
  const boolean = matchMedia('(prefers-reduced-motion)');
  const preference = matchMedia('(prefers-reduced-motion: no-preference)');
  const changes: boolean[] = [];
  preference.addEventListener('change', (event) => changes.push(event.matches));
  expect([boolean.matches, preference.matches]).toEqual([false, true]);
  set(true);
  expect([boolean.matches, preference.matches]).toEqual([true, false]);
  set(false);
  expect(changes).toEqual([false, true]);
});
