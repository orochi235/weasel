/**
 * Property test of the URL fragment's records against one rule: however late the `hashchange` events of the page's
 * navigations come, and whatever writes the browser refuses meanwhile, the records, the fragment, and what a
 * subscriber was told end as if each event had come as soon as its navigation was made.
 */
import * as fc from 'fast-check';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { runs, tally, timeoutFor } from './pbt.fixture';
import { fragmentOf, parseFragment, type Records } from './urlFragment';
import { createUrlHashRecords } from './urlHashRecords';

const key = fc.constantFrom('a', 'b', 'c');
const value = fc.constantFrom('1', '2');
const records = fc.dictionary(key, value, { noNullPrototype: true }).map((r) => new Map(Object.entries(r)));
/** Records, or an anchor when null. */
const target = fc.option(records, { freq: 2 });

type Step =
  | { kind: 'go' | 'silent'; to: Records | null }
  | { kind: 'edit'; key: string; raw: string | undefined }
  | { kind: 'refuse'; on: boolean }
  | { kind: 'query' | 'deliver' | 'read' | 'wait' };

const step: fc.Arbitrary<Step> = fc.oneof(
  { weight: 5, arbitrary: fc.record({ kind: fc.constant('go' as const), to: target }) },
  { weight: 5, arbitrary: fc.record({ kind: fc.constant('edit' as const), key, raw: fc.option(value, { nil: undefined, freq: 3 }) }) },
  { weight: 3, arbitrary: fc.constant<Step>({ kind: 'deliver' }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('silent' as const), to: target }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('refuse' as const), on: fc.boolean() }) },
  { weight: 1, arbitrary: fc.constantFrom<Step>({ kind: 'query' }, { kind: 'read' }, { kind: 'wait' }) },
);

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('ends as if every event had come at once', async () => {
  const t = tally();
  const replaceState = window.history.replaceState.bind(window.history);
  let refusing = false;
  vi.spyOn(window.history, 'replaceState').mockImplementation((...args) => {
    if (refusing) t.count('refused');
    else replaceState(...args);
  });
  const url = createUrlHashRecords(() => {});
  let count = 0;

  await fc.assert(fc.property(fc.array(step, { minLength: 1, maxLength: 14 }), (steps) => {
    const queued: HashChangeEvent[] = [];
    refusing = false;
    replaceState(null, '', '#');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    const told = new Map(url.read());
    const off = url.subscribe('', (changes) => {
      for (const [k, v] of changes) {
        if (v === undefined) told.delete(k);
        else told.set(k, String(v));
      }
    });
    // What the records and the fragment would be had each event come at once.
    let held: Records = new Map();
    let fragment = '';
    const arrive = (to: Records | null): string => {
      fragment = to ? fragmentOf(to) : `#anchor-${count++}`;
      held = to ?? held;
      return fragment || '#';
    };
    const deliver = (n = queued.length): void => {
      for (const event of queued.splice(0, n)) window.dispatchEvent(event);
    };
    const wait = (): void => {
      deliver();
      vi.advanceTimersByTime(300);
    };
    const run = (s: Step): void => {
      // Going where the page already is changes nothing and sends no event.
      if ('to' in s && s.to && fragmentOf(s.to) === window.location.hash) return;
      if (s.kind === 'go') {
        const oldURL = window.location.href;
        window.history.pushState(null, '', arrive(s.to));
        queued.push(new HashChangeEvent('hashchange', { oldURL, newURL: window.location.href }));
      } else if (s.kind === 'silent') {
        wait();
        replaceState(null, '', arrive(s.to));
        url.read();
        wait();
      } else if (s.kind === 'edit') {
        try {
          url.edit(s.key, s.raw);
        } catch {
          return;
        }
        if (queued.length > 0) t.count('early');
        if (s.raw === undefined) told.delete(s.key);
        else told.set(s.key, s.raw);
        if (s.raw === undefined && !held.has(s.key)) return;
        const next = new Map(held);
        if (s.raw === undefined) next.delete(s.key);
        else next.set(s.key, s.raw);
        held = next;
        if (next.size > 0 || parseFragment(fragment)) fragment = fragmentOf(next);
      } else if (s.kind === 'refuse') refusing = s.on;
      else if (s.kind === 'query') replaceState(null, '', `?q=${count++}${window.location.hash}`);
      else if (s.kind === 'deliver') deliver(1);
      else if (s.kind === 'read') url.read();
      else wait();
    };
    try {
        for (const s of steps) run(s);
      refusing = false;
      deliver();
      vi.advanceTimersByTime(60_000);
      expect(url.read()).toEqual(held);
      const there = parseFragment(fragment);
      if (there) expect(parseFragment(window.location.hash)).toEqual(there);
      else expect(window.location.hash).toBe(fragment);
      // A fragment no event named is told of with the next one.
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      expect(told).toEqual(held);
    } finally {
      off();
    }
  }), runs(500));
  t.atLeast('early', 200);
  t.atLeast('refused', 50);
}, timeoutFor(500, 10));
