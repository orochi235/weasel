/**
 * Property test of `PrefsFormScope.canEditAt` as `usePrefsState` gives it, over the random stores of `store.layers.fixture.ts`:
 * it is another function wherever an answer of it is another, since an app may draw a value again by that alone.
 */
import { act, renderHook } from '@testing-library/react';
import * as fc from 'fast-check';
import { afterEach, expect, it, vi } from 'vitest';
import { type PrefSelection, PREF_ELSE } from '@weasel-js/prefs-schema';
import { runs, tally, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';
import { LOCKS_RECORD } from './layers';
import { usePrefsState } from './react';
import { autoRecord, emptyRecord } from './stamp';
import { apply, type Op, opOf, own, type Selector, selectorsOf, storeOf, world, type World } from './store.layers.fixture';

const t = tally();
/** How many answers each kind of step turned. */
const turned = new Map<Step['by'], number>();
const N = 'g.n';

type Step = { by: 'store' | 'lock' | 'selection'; op: Op } | { by: 'edit' } | { by: 'reset' };
interface Case { w: World; selector: string; option: string | undefined; layer: string | undefined; steps: Step[] }

const stepOf = (w: World): fc.Arbitrary<Step> => {
  const layer = fc.constantFrom(...w.layers.map(({ name }) => name));
  const locks = fc.constantFrom('lock' as const, 'lock' as const, 'unlock' as const);
  const chosen = fc.constantFrom(...selectorsOf(w).filter(({ by }) => by !== 'where')).chain(({ by, ids, options }) => fc.tuple(fc.constant(by), fc.constantFrom(...ids.slice(0, options))));
  return fc.oneof(
    { weight: 4, arbitrary: opOf(w).map((op): Step => ({ by: 'store', op })) },
    { weight: 5, arbitrary: fc.constantFrom<Step>({ by: 'edit' }, { by: 'reset' }) },
    { weight: 2, arbitrary: fc.tuple(locks, layer).map(([turn, on]): Step => ({ by: 'lock', op: { do: turn, paths: [N], layer: on } })) },
    { weight: 3, arbitrary: fc.tuple(chosen, layer).map(([[path, value], on]): Step => ({ by: 'selection', op: { do: 'set', path, at: undefined, value, cascade: false, layer: on } })) },
  );
};

/** `w` with every layer open to writes and to locks, and none set yet. In most of the worlds a step turns no answer, since each
 *  is no from the start; here most are yes. */
const opened = (w: World): World => ({
  ...w, holders: undefined, writes: w.writes ?? w.layers[0]!.name,
  layers: w.layers.map((l) => ({ ...l, readOnly: false, canLock: true, records: own(Object.entries(l.records).filter(([path]) => path !== LOCKS_RECORD)) })),
});
const both = world.filter(({ selectors }) => selectors.length > 1).map(opened);
/** `w` with `record` for the pref in its nearest layer. */
const withNearest = (w: World, record: unknown): World => ({ ...w, layers: w.layers.map((l, i) => (i === 0 ? { ...l, records: { ...l.records, [N]: record } } : l)) });
const optionOf = (s: Selector): fc.Arbitrary<string | undefined> => fc.constantFrom(undefined, ...s.ids, ...s.ids);
const anyCase = fc.oneof({ weight: 1, arbitrary: world }, { weight: 3, arbitrary: both }).chain((w) => fc.constantFrom(...w.selectors).chain((s) => fc.record({
  w: fc.constant(w), selector: fc.constant(s.by), option: optionOf(s), layer: fc.constantFrom(undefined, ...w.layers.map(({ name }) => name)),
  steps: fc.array(stepOf(w), { minLength: 1, maxLength: 8, size: 'max' }),
})));
/** A form whose layer has a value of its own for one option of the outer selector, and splits the rest by the form's: whether
 *  it can edit the pref turns on the current option of the outer one, which a step then sets. */
const turning = both.filter(({ selectors: [outer] }) => outer!.by === 'mode' && outer!.options > 1).chain((w) => {
  const [mode, inner] = w.selectors as [Selector, Selector];
  const record = { $by: 'mode', $in: own([[mode.ids[0]!, 7]]), [PREF_ELSE]: { $by: inner.by, $in: {}, [PREF_ELSE]: 8 } };
  const to = fc.constantFrom(...mode.ids.slice(0, mode.options)).map((value): Step => ({ by: 'selection', op: { do: 'set', path: 'mode', at: undefined, value, cascade: false, layer: 'l0' } }));
  return fc.record({
    w: fc.constant(withNearest(w, record)),
    selector: fc.constant(inner.by), option: optionOf(inner), layer: fc.constant('l0'), steps: fc.tuple(to, to, stepOf(w), to),
  });
});
/** A form whose layer reads the same at every option, over what the layers behind and the schema split: a reset uncovers those. */
const uncovering = both.chain((w) => fc.constantFrom(...w.selectors).chain((s) => fc.constantFrom<unknown>(emptyRecord(0), autoRecord(0), 7).chain((record) => fc.record({
  w: fc.constant(withNearest(w, record)), selector: fc.constant(s.by), option: optionOf(s), layer: fc.constant('l0'),
  steps: fc.tuple(fc.constant<Step>({ by: 'reset' }), stepOf(w)),
}))));
const cases: fc.Arbitrary<Case> = fc.oneof({ weight: 4, arbitrary: anyCase }, { weight: 1, arbitrary: turning }, { weight: 3, arbitrary: uncovering });

function check({ w, selector, option, layer, steps }: Case, store: ReturnType<typeof storeOf>['store']): void {
  const { result, unmount } = renderHook(() => usePrefsState(store, { scope: { selector, option }, layer }).form);
  // Each option of the leaf's other selectors, and none named, which reads at the current ones.
  const grid = selectorsOf(w).filter(({ by }) => by !== selector)
    .reduce<PrefSelection[]>((all, { by, ids }) => all.flatMap((at) => [at, ...[...ids, PREF_ELSE].map((id) => ({ ...at, [by]: id }))]), [{}]);
  const ask = () => {
    const { canEditAt } = result.current.scope!;
    return { canEditAt, answers: grid.map((at) => canEditAt(N, at)) };
  };
  let was = ask();
  for (const [i, step] of steps.entries()) {
    act(() => {
      if (step.by === 'edit') result.current.onChange(N, 1000 + i);
      else if (step.by === 'reset') result.current.onReset(N);
      else apply(store, step.op);
    });
    const now = ask();
    if (now.answers.some((answer, at) => answer !== was.answers[at])) {
      expect(now.canEditAt, `${i} ${JSON.stringify({ w, selector, option, layer, steps })}`).not.toBe(was.canEditAt);
      t.count(step.by);
      turned.set(step.by, (turned.get(step.by) ?? 0) + 1);
    }
    was = now;
  }
  unmount();
}

afterEach(() => vi.restoreAllMocks());

it('`canEditAt` is another function once an edit, a reset, a lock, or a change of selection turns an answer', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  let ran = 0;
  await fc.assert(fc.asyncProperty(cases, async (each) => {
    ran++;
    const { store, caches } = storeOf(each.w);
    try { check(each, store); } finally {
      warn.mockClear();
      await Promise.all(caches.map((cache) => cache.close()));
    }
  }), runs(1000));
  for (const what of ['store', 'edit', 'reset', 'lock', 'selection']) t.atLeast(what, 5);
  // eslint-disable-next-line no-console -- how much a deep run met is known only from its log
  console.log(`[formMember.pbt] ran ${ran} cases; answers turned by ${[...turned].map(([what, n]) => `${what}: ${n}`).join('; ')}`);
}, timeoutFor(1000, 60));
