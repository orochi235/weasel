/**
 * Property test of the route-conflict detector against the matcher it describes: two key bindings, each firing
 * its own action, are reported together exactly when some keystroke, on some platform and in some engagement
 * state, matches both at equal specificity, so that declaration order alone picks one. Owners engage on their
 * own, and a keystroke names a key, a physical key `code`, or both, as a press on a US or a French AZERTY keyboard
 * reports them. A hotkey action shadows a tool's binding exactly when some keystroke matches both, at any rank.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { eventKeyName, matchSpec, specificity, type KeySpec, type PhaseSpec } from '@weasel-js/gestures';
import type { Contribution } from '../../../contributions/types';
import { keyEvents, modSpec, runs, tally, timeoutFor } from '../../../pbt.fixture';
import { findConflicts, findScopedConflicts } from './conflicts';
import type { Action } from '../../../interactions/actions/action';

const KEYS = ['a', 'A', 'b', '1', '&', '!', ['a', 'Enter'], 'Enter', '+', 'Esc', 'Escape', 'Space', ' ', 'Asterisk', '*', 'Shift'] as const;
const EVENT_KEYS = ['a', 'b', '1', '&', '!', 'Enter', '+', 'Escape', ' ', '*', 'Shift'];
const CODES = ['KeyA', 'Enter', 'Digit1', 'Space', 'ShiftLeft', 'Escape'];
/** What no spec's `key` names: alone it matches by `code`, and as a chord, typing no Latin character, by the
 *  letter or digit its code bears too. */
const UNNAMED = 'я';
const PHASES: (PhaseSpec | undefined)[] = [
  undefined, 'initial', 'engaged', '*',
  [{ channel: '*', phase: 'initial' }], [{ channel: '*', phase: 'engaged' }], [{ channel: '*', phase: '*' }],
  [{ channel: '&', phase: 'initial' }, { channel: '&', phase: 'engaged' }],
  [{ channel: 'o0', phase: 'engaged' }], [{ channel: 'o1', phase: 'initial' }],
];

const keySpec: fc.Arbitrary<KeySpec> = fc.record({
  key: fc.constantFrom(...KEYS), mods: modSpec, phase: fc.constantFrom(...PHASES),
  code: fc.option(fc.oneof(fc.constantFrom(...CODES), fc.subarray(CODES, { minLength: 1 })), { nil: undefined, freq: 2 }),
}).map(({ key, mods, phase, code }) => ({
  kind: 'key', key: typeof key === 'string' ? key : [...key],
  ...(code !== undefined ? { code } : {}),
  ...(mods !== undefined ? { mods } : {}), ...(phase !== undefined ? { phase } : {}),
}) as KeySpec);

const subsets = <T>(xs: readonly T[]): T[][] => xs.reduce<T[][]>((acc, x) => [...acc, ...acc.map((s) => [...s, x])], [[]]);
const KEYSTROKES = [
  ...EVENT_KEYS.flatMap((key) => keyEvents(key)),
  ...CODES.flatMap((code) => keyEvents(UNNAMED).map((e) => ({ ...e, code }))),
  // What each code types on a US or an AZERTY keyboard, in the Shift state it takes: AZERTY's digits take Shift.
  ...([['a', 'KeyA'], ['Enter', 'Enter'], ['1', 'Digit1'], [' ', 'Space'], ['Shift', 'ShiftLeft'], ['Escape', 'Escape']] as const)
    .flatMap(([key, code]) => keyEvents(key).map((e) => ({ ...e, code }))),
  ...keyEvents('!').filter((e) => e.shiftKey).map((e) => ({ ...e, code: 'Digit1' })),
  ...keyEvents('&').filter((e) => !e.shiftKey).map((e) => ({ ...e, code: 'Digit1' })),
];

interface Bound { owner: string; spec: KeySpec }

const entries = fc.array(fc.array(keySpec, { minLength: 1, maxLength: 2 }), { minLength: 1, maxLength: 3 })
  .map((owners) => owners.map((specs, i): Contribution<unknown> => ({
    id: `o${i}`,
    eligibility: { always: true },
    bindings: specs.map((spec, j) => ({ spec, actionId: `o${i}.act${j}` })),
  })));

/** Whether some keystroke fires both at the same rank. */
function tie(a: Bound, b: Bound): boolean {
  const engagedSets = subsets([...new Set([a.owner, b.owner, 'o0', 'o1', 'other'])]);
  for (const apple of [true, false]) {
    const same = specificity(a.spec, apple).join() === specificity(b.spec, apple).join();
    if (!same) continue;
    for (const engaged of engagedSets) {
      const channels = new Set(engaged);
      for (const e of KEYSTROKES) {
        const ev = { kind: 'key' as const, ...e };
        if (matchSpec(ev, a.spec, apple, { selfChannel: a.owner, engagedChannels: channels })
          && matchSpec(ev, b.spec, apple, { selfChannel: b.owner, engagedChannels: channels })) return true;
      }
    }
  }
  return false;
}

const keysOf = (b: Bound) => [b.spec.key].flat().map((k) => eventKeyName(k).toLowerCase());
const sharesKey = (a: Bound, b: Bound) => keysOf(a).some((k) => keysOf(b).includes(k));
/** Whether they tie with both owners engaged or both idle, which the detector once read as the only states. */
function tieOnKeysTogether(a: Bound, b: Bound): boolean {
  return [new Set<string>(), new Set([a.owner, b.owner])].some((channels) => KEYSTROKES.some((e) => [true, false].some((apple) => {
    const ev = { kind: 'key' as const, ...e };
    return specificity(a.spec, apple).join() === specificity(b.spec, apple).join()
      && matchSpec(ev, a.spec, apple, { selfChannel: a.owner, engagedChannels: channels })
      && matchSpec(ev, b.spec, apple, { selfChannel: b.owner, engagedChannels: channels });
  })));
}

describe('findConflicts', () => {
  it('reports two bindings together exactly when one keystroke fires both at equal rank', async () => {
    const t = tally();
    await fc.assert(fc.property(entries, (es) => {
      const bound: Bound[] = es.flatMap((e) => (e.bindings ?? []).map((b) => ({ owner: e.id, spec: b.spec as KeySpec })));
      const conflicts = findConflicts(es);
      for (let i = 0; i < bound.length; i++) {
        for (let j = i + 1; j < bound.length; j++) {
          const a = bound[i]!;
          const b = bound[j]!;
          const want = tie(a, b);
          const got = conflicts.some((c) => (a.owner === b.owner
            ? c.ownerIds.filter((o) => o === a.owner).length >= 2
            : c.ownerIds.includes(a.owner) && c.ownerIds.includes(b.owner)));
          if (want) t.hit('tie');
          if (want && a.owner !== b.owner && !tieOnKeysTogether(a, b)) t.hit('tie apart');
          if (want && a.spec.code !== undefined && b.spec.code !== undefined && !sharesKey(a, b)) t.hit('tie by code');
          if (want && (a.spec.code === undefined) !== (b.spec.code === undefined) && !sharesKey(a, b)) t.hit('tie by chord');
          // A conflict names every member of a shared bucket that ties with another, so only a pair
          // standing alone says it does not tie.
          if (bound.length === 2) {
            if (!want) t.hit('apart alone');
            expect(got, `${JSON.stringify(a)} vs ${JSON.stringify(b)}`).toBe(want);
          } else if (want) expect(got).toBe(true);
        }
      }
    }), runs(400));
    t.expectHit('tie', 'apart alone', 'tie apart', 'tie by code', 'tie by chord');
  }, timeoutFor(400, 10));
});

/** Whether some keystroke fires both, whatever their ranks. */
function bothMatch(a: KeySpec, b: KeySpec): boolean {
  return [true, false].some((apple) => KEYSTROKES.some((e) => {
    const ev = { kind: 'key' as const, ...e };
    return matchSpec(ev, a, apple) && matchSpec(ev, b, apple);
  }));
}

const unphased = keySpec.map(({ phase: _phase, ...spec }) => spec as KeySpec);

describe('findScopedConflicts', () => {
  it('reports a hotkey action shadowing a tool exactly when one keystroke fires both', async () => {
    const t = tally();
    await fc.assert(fc.property(unphased, unphased, (a, b) => {
      const action = { id: 'h', label: 'h', scope: 'hotkey', defaultBinding: a, invoker: { timing: 'immediate', run: () => {} } } as Action;
      const tool: Contribution<unknown> = { id: 't', eligibility: { focus: true }, bindings: [{ spec: b, actionId: 't.act' }] };
      const want = bothMatch(a, b);
      t.hit(want ? 'shadow' : 'apart');
      const got = findScopedConflicts({ registry: [tool], actions: [action] }).some((c) => c.shadows === true);
      expect(got, `${JSON.stringify(a)} over ${JSON.stringify(b)}`).toBe(want);
    }), runs(400));
    t.expectHit('shadow', 'apart');
  }, timeoutFor(400, 10));
});
