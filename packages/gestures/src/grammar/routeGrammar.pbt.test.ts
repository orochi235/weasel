/**
 * Property tests of the route grammars: every parsed route formats to a string that parses back to it, any
 * string that parses is a fixpoint of format-then-parse, whitespace between slots means nothing, key routes
 * round-trip, and folding shift pairs keeps the set of shift states each route accepts.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { runs, timeoutFor } from '../pbt.fixture';
import { GESTURE_DESCRIPTORS, getGestureDescriptor, isKeyGesture, isMimeGesture, type GestureName } from './gestures';
import { decodeMimeList, encodeMimeList, escapeArg, escapeMimeArg, escapeTarget } from './routeEscape';
import { routeToSpec } from './routeToSpec';
import { collapseShiftPairs } from './collapseShiftPairs';
import { foldKeyRoute, formatKeyRoute, parseKeyRoute, type OptionalMod } from './keyRouteGrammar';
import {
  RESERVED_ID_NAMES, RESERVED_ID_PREFIXES, VALID_MOD_NAMES, formatPhaseAtom, formatRoute,
  parseRoute, type ModRequirement, type ParsedModifiers, type ParsedRoute, type PhaseAtom,
} from './routeGrammar';

const RUNS = 300;

const charsOf = (chars: string, max: number): fc.Arbitrary<string> =>
  fc.string({ unit: fc.constantFrom(...chars), minLength: 1, maxLength: max });

const toolId = charsOf('abrz09-_.() =>+?/:', 6)
  .filter((s) => s === s.trim() && !RESERVED_ID_NAMES.has(s) && !RESERVED_ID_PREFIXES.has(s[0]!));
const atom: fc.Arbitrary<PhaseAtom> = fc.record({
  channel: fc.oneof(fc.constantFrom('&', '*'), toolId),
  phase: fc.constantFrom('initial', 'engaged', '*'),
});

/** A MIME glob, holding every delimiter the arg slot and the list have: `)`, `|`, `"`, `\`, a sigil, whitespace. */
const glob = charsOf('aZ1 ()?+=|/*я\\"', 6);
/** A drop, carry, or paste arg: a list of globs, as `encodeMimeList` writes it. */
const mimeArg = fc.array(glob, { minLength: 1, maxLength: 3 }).map(encodeMimeList);
/** A key the key-route grammar can spell: the `?` key, or one with no `?` that is not the `*` wildcard. */
const keyName = fc.oneof(fc.constant('?'), charsOf('aZ1 )(+=*я\\', 4).filter((s) => !s.includes('?') && s !== '*'));
/** A key gesture's arg: a key route, whatever its parens and backslashes. */
const keyArg = fc.record({ key: keyName, optionalMods: fc.shuffledSubarray([...VALID_MOD_NAMES] as OptionalMod[]) })
  .map(formatKeyRoute);
const target = fc.oneof(
  fc.constantFrom('*', 'empty', 'selected-body', 'kind:rect', 'kind:app:note:selected', 'affordance:handle:nw'),
  charsOf('ak:=>()*- +?@\\\t', 6).filter((s) => !RESERVED_ID_PREFIXES.has(s[0]!)),
);
const requirement = fc.constantFrom<ModRequirement | undefined>(undefined, 'required', 'optional');
const mods: fc.Arbitrary<ParsedModifiers> = fc.tuple(...VALID_MOD_NAMES.map(() => requirement)).map((reqs) => {
  const out: ParsedModifiers = {};
  VALID_MOD_NAMES.forEach((name, i) => { if (reqs[i]) out[name] = reqs[i]; });
  return out;
});

const route: fc.Arbitrary<ParsedRoute> = fc.constantFrom(...GESTURE_DESCRIPTORS.map((d) => d.name)).chain((gesture: GestureName) => {
  const desc = getGestureDescriptor(gesture);
  const arg = !desc.arg ? fc.constant(undefined)
    : isKeyGesture(gesture) ? fc.oneof(fc.constant('*'), keyArg)
    : isMimeGesture(gesture) ? fc.oneof(fc.constant('*'), mimeArg)
    : desc.arg.values === 'count' ? fc.oneof(fc.constant('*'), fc.integer({ min: 2, max: 40 }).map(String))
    : desc.arg.values === 'free' ? fc.constant('*')
      : fc.constantFrom('*', ...desc.arg.values);
  return fc.record({
    phases: fc.array(atom, { minLength: 1, maxLength: 3 }),
    arg,
    target: desc.hasTarget ? target : fc.constant(undefined),
    modifiers: mods,
    held: gesture === 'hover' ? requirement : fc.constant(undefined),
  }).map(({ held, ...r }): ParsedRoute => {
    // An omitted slot parses to the descriptor's default, so a `*` arg on a gesture whose default is a value is
    // the slot spelled out, and parses back as `*`. A modifier the key route names leaves the mod slot.
    const inKey = isKeyGesture(gesture) && r.arg !== undefined && r.arg !== '*' ? parseKeyRoute(r.arg).optionalMods : [];
    const modifiers = Object.fromEntries(Object.entries(r.modifiers).filter(([m]) => !inKey.includes(m as OptionalMod))) as ParsedModifiers;
    return { ...r, modifiers, gesture, ...(held ? { held } : {}) };
  });
});

/** `r` written with whitespace wherever the grammar allows it, and none of the canonical spacing. */
function messy(r: ParsedRoute, spaces: readonly string[]): string {
  let i = 0;
  const w = (): string => spaces[i++ % spaces.length]!;
  const desc = getGestureDescriptor(r.gesture);
  let out = `${w()}[${w()}${r.phases.map(formatPhaseAtom).join(`${w()},${w()}`)}${w()}]${w()}${r.gesture}${w()}`;
  if (desc.arg && r.arg !== undefined) out += `(${isMimeGesture(r.gesture) ? escapeMimeArg(r.arg) : escapeArg(r.arg)})`;
  if (desc.hasTarget && r.target !== undefined) out += `${w()}=>${w()}${escapeTarget(r.target)}`;
  for (const name of VALID_MOD_NAMES) {
    const req = r.modifiers[name];
    if (req) out += `${w()}${req === 'required' ? '+' : '?'}${name}`;
  }
  if (r.held) out += `${w()}${r.held === 'required' ? '+' : '?'}held`;
  return out + w();
}

describe('formatRoute and parseRoute', () => {
  it('a parsed route formats to a string that parses back to it', async () => {
    await fc.assert(fc.property(route, (r) => {
      expect(parseRoute(formatRoute(r))).toEqual(r);
    }), runs(RUNS));
  }, timeoutFor(RUNS, 2));

  it('a target ending in whitespace or a backslash, with no modifier after it, reads back', async () => {
    const targeted = route.filter((r) => r.target !== undefined);
    const ending = fc.constantFrom(' ', '\t', '\\', '  ', ' \\');
    await fc.assert(fc.property(targeted, ending, fc.constantFrom('', ' ', '\t '), (r, end, after) => {
      const bare: ParsedRoute = { phases: r.phases, gesture: r.gesture, arg: r.arg, target: `k${end}`, modifiers: {} };
      expect(parseRoute(formatRoute(bare) + after)).toEqual(bare);
    }), runs(RUNS));
  }, timeoutFor(RUNS, 1));

  it('whitespace between the slots changes nothing', async () => {
    const spaces = fc.array(fc.constantFrom('', ' ', '  ', '\t', ' \n '), { minLength: 1, maxLength: 20 });
    await fc.assert(fc.property(route, spaces, (r, ws) => {
      expect(parseRoute(messy(r, ws))).toEqual(r);
    }), runs(RUNS));
  }, timeoutFor(RUNS, 2));

  it('any string that parses is a fixpoint of format-then-parse, and junk throws an Error', async () => {
    const piece = fc.constantFrom(
      '[', ']', '[initial]', '[*:*]', '[rect:engaged,*]', ',', ':', '&', '*', ' ', 'click', 'keyDown', 'hover', 'wheel',
      'multiTouch', 'drop', '(', ')', '(a)', '(up)', '(2)', '(11)', '(02)', '=>', ' => ', 'empty', 'kind:x', '+shift', '?mod', '+held',
      '?alt', '+meta', '!', '@', 'held', 'x', '|', '\\', '\\)', '"', 'carry', 'paste(', '\\+',
    );
    let parsed = 0;
    await fc.assert(fc.property(fc.array(piece, { maxLength: 9 }), (pieces) => {
      const s = pieces.join('');
      let r: ParsedRoute;
      try {
        r = parseRoute(s);
      } catch (e) {
        expect(e).toBeInstanceOf(Error);
        return;
      }
      parsed++;
      expect(parseRoute(formatRoute(r))).toEqual(r);
    }), runs(RUNS * 4));
    expect(parsed).toBeGreaterThan(0);
  }, timeoutFor(RUNS * 4, 1));
});

describe('MIME lists', () => {
  it('read back through a route as the globs they were written from', async () => {
    const globs = fc.array(glob, { minLength: 1, maxLength: 4 }).filter((g) => !(g.length === 1 && g[0] === '*'));
    await fc.assert(fc.property(globs, fc.constantFrom('drop', 'carry', 'paste'), (g, gesture) => {
      const arg = encodeMimeList(g);
      expect(decodeMimeList(arg)).toEqual(g);
      const r: ParsedRoute = { phases: [{ channel: '*', phase: '*' }], gesture: gesture as GestureName, arg, target: gesture === 'carry' ? '*' : undefined, modifiers: {} };
      expect(routeToSpec(parseRoute(formatRoute(r)))).toMatchObject({ types: g });
    }), runs(RUNS));
  }, timeoutFor(RUNS, 1));
});

describe('key routes', () => {
  const optional = fc.shuffledSubarray([...VALID_MOD_NAMES] as OptionalMod[]);

  it('parse back from their canonical form', async () => {
    await fc.assert(fc.property(keyName, optional, (k, optionalMods) => {
      const r = { key: k, optionalMods };
      expect(parseKeyRoute(formatKeyRoute(r))).toEqual(r);
    }), runs(RUNS));
  }, timeoutFor(RUNS, 1));
});

/** The shift states a route accepts, under a name for everything else about it as the matcher reads it: a key by its
 *  event name in any case, the phases as a set, a MIME list as a set of globs in any case. */
function shiftStates(routes: readonly string[]): Map<string, Set<boolean>> {
  const out = new Map<string, Set<boolean>>();
  for (const raw of routes) {
    const r = parseRoute(raw);
    const folded = foldKeyRoute(r);
    const { shift } = folded.modifiers;
    const arg = folded.arg === undefined ? ''
      : isKeyGesture(r.gesture) ? folded.arg.toLowerCase()
        : isMimeGesture(r.gesture) ? [...new Set(decodeMimeList(folded.arg).map((g) => g.toLowerCase()))].sort().join('|')
          : folded.arg;
    const phases = [...new Set(r.phases.map(formatPhaseAtom))].sort().join(',');
    const name = JSON.stringify([r.gesture, arg, r.target ?? '', phases, VALID_MOD_NAMES.map((m) => (m === 'shift' ? '' : folded.modifiers[m] ?? '')), r.held ?? '']);
    const states = out.get(name) ?? new Set<boolean>();
    if (shift !== 'required') states.add(false);
    if (shift !== undefined) states.add(true);
    out.set(name, states);
  }
  return out;
}

describe('collapseShiftPairs', () => {
  it('accepts exactly the shift states its input did, in no more routes', async () => {
    // Spellings of one input: a key alias and letter case, phases in either order, a MIME list reordered.
    const base = fc.constantFrom(
      '[initial] keyDown(a)', '[initial] keyDown(A)', '[initial] keyDown(a) +mod', '[*] click => empty',
      '[engaged] keyDown(b) ?alt', '[engaged] keyDown(b?alt)', '[*:*] keyDown(Esc)', '[*:*] keyDown(escape)',
      '[initial,engaged] click', '[engaged,initial] click', '[engaged,initial,engaged] click',
      '[*:*] drop(image/*|text/plain)', '[*:*] drop(Text/Plain|image/*)',
    );
    const shift = fc.constantFrom('', ' +shift', ' ?shift');
    let folded = 0;
    await fc.assert(fc.property(fc.array(fc.tuple(base, shift), { maxLength: 8 }), (pairs) => {
      const input = pairs.map(([b, s]) => formatRoute(parseRoute(b + s)));
      const output = collapseShiftPairs(input);
      expect(output.length).toBeLessThanOrEqual(input.length);
      if (output.length < input.length) folded++;
      expect(shiftStates(output)).toEqual(shiftStates(input));
    }), runs(RUNS));
    expect(folded).toBeGreaterThan(0);
  }, timeoutFor(RUNS, 2));

  it('folds every pair of spellings of one input that differ only in Shift', async () => {
    const spellings = fc.constantFrom(
      ['[*:*] keyDown(Esc)', '[*:*] keyDown(escape)'],
      ['[initial] keyDown(a)', '[initial] keyDown(A)'],
      ['[initial,engaged] click', '[engaged,initial] click'],
      ['[*:*] drop(image/*|text/plain)', '[*:*] drop(Text/Plain|image/*)'],
    );
    await fc.assert(fc.property(spellings, fc.boolean(), ([a, b], flip) => {
      const pair = flip ? [`${b} +shift`, a!] : [a!, `${b} +shift`];
      expect(collapseShiftPairs(pair)).toHaveLength(1);
    }), runs(50));
  });
});
