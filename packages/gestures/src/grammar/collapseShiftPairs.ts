import { isKeyGesture, isMimeGesture } from './gestures';
import { foldKeyRoute } from './keyRouteGrammar';
import { decodeMimeList } from './routeEscape';
import { VALID_MOD_NAMES } from './modifierNames';
import { formatRoute, parseRoute, type ParsedModifiers, type ParsedRoute, type PhaseAtom } from './routeGrammar';
import { matchPhase, modRequirements, type KeyRequirements } from '../ui/match';
import { foldKey } from '../ui/keyLetter';
import { isCatchAllGlob, mimeEssence, mimeMatchesGlob } from '../ui/ingestTypes';
import type { ModSpec } from '../ui/spec';

/** Visual-collapse pass: given a list of route strings, fold pairs that
 *  differ ONLY in `shift` presence (one has `+shift`, the other doesn't,
 *  everything else matching the same input) into a single route with
 *  `?shift`. Two routes match the same input when the matcher accepts the
 *  same events for both, however they are spelled: a key route's optional
 *  modifiers count as the route's own (`keyDown(a?alt)` and
 *  `keyDown(a) ?alt +shift` are a pair), a key by its event name in any case
 *  (`Esc` and `escape`), modifiers by the physical keys they ask for on each
 *  platform (`+ctrl +meta` and `+ctrl +meta +mod`), phases by the engagement
 *  states they accept (`[*:*]` and `[*:initial,*:engaged]`), and a MIME list
 *  by the essences it accepts (`text/plain;charset=utf-8` and `text/plain`).
 *
 *  Preserves input order — the first member of each fold-pair holds the
 *  position; the second is dropped. Does NOT fold other modifier
 *  pairs (alt/ctrl/meta/mod) — those tend to carry meaning across the
 *  same key.
 */
export function collapseShiftPairs(routes: readonly string[]): string[] {
  if (routes.length < 2) return [...routes];
  const parsed = routes.map((r) => {
    const p = parseRoute(r);
    return { raw: r, p, folded: foldKeyRoute(p) };
  });
  const consumed = new Set<number>();
  const out: string[] = [];
  for (let i = 0; i < parsed.length; i++) {
    if (consumed.has(i)) continue;
    const a = parsed[i]!;
    // Look ahead for a twin: same gesture/arg/target/phases/mods-except-shift.
    let twinIndex = -1;
    for (let j = i + 1; j < parsed.length; j++) {
      if (consumed.has(j)) continue;
      if (isShiftTwin(a, parsed[j]!)) { twinIndex = j; break; }
    }
    if (twinIndex < 0) { out.push(a.raw); continue; }
    consumed.add(twinIndex);
    // Emit the union with shift marked optional.
    const folded: ParsedRoute = {
      ...a.p,
      modifiers: { ...withoutShift(a.p.modifiers), shift: 'optional' },
    };
    out.push(formatRoute(folded));
  }
  return out;
}

interface Folded {
  p: ParsedRoute;
  folded: { arg: string | undefined; modifiers: ParsedModifiers };
}

function isShiftTwin(a: Folded, b: Folded): boolean {
  if (a.p.gesture !== b.p.gesture) return false;
  if (a.p.held !== b.p.held) return false;
  if (canonicalArg(a) !== canonicalArg(b)) return false;
  if (a.p.target !== b.p.target) return false;
  if (!samePhases(a.p.phases, b.p.phases)) return false;
  // Exactly one must have shift required; the other must lack shift.
  const aShift = a.folded.modifiers.shift;
  const bShift = b.folded.modifiers.shift;
  if ((aShift === 'required') === (bShift === 'required')) return false;
  if (aShift === 'optional' || bShift === 'optional') return false;
  // Every other physical key must be asked for alike on both platforms, as `matchModifiers` reads the names.
  return PLATFORMS.every((apple) => {
    const x = keysBesideShift(a.folded.modifiers, apple);
    const y = keysBesideShift(b.folded.modifiers, apple);
    return x.alt === y.alt && x.ctrl === y.ctrl && x.meta === y.meta;
  });
}

const PLATFORMS = [true, false] as const;

/** What `mods` asks of each physical key on a platform, as the matcher reads it ({@link modRequirements}): `mod` folds
 *  into Meta or Ctrl, the stronger requirement winning, so `+ctrl +meta` and `+ctrl +meta +mod` ask the same. */
function keysBesideShift(mods: ParsedModifiers, apple: boolean): KeyRequirements {
  const spec: ModSpec = {};
  for (const name of VALID_MOD_NAMES) {
    const req = mods[name];
    if (req !== undefined && name !== 'shift') spec[name] = req === 'required' ? true : 'optional';
  }
  return modRequirements(spec, apple);
}

/** The arg as the matcher reads it: a key in any case, as `matchKey` compares it; a MIME list as the essences of its
 *  globs, since `matchIngestTypes` accepts any member and compares essences, any catch-all reading as one, and a glob
 *  another one covers left out. */
function canonicalArg(r: Folded): string | undefined {
  const arg = r.folded.arg;
  if (arg === undefined) return undefined;
  if (isKeyGesture(r.p.gesture)) return foldKey(arg);
  if (isMimeGesture(r.p.gesture)) {
    const globs = decodeMimeList(arg);
    if (globs.some(isCatchAllGlob)) return '*';
    const essences = [...new Set(globs.map(mimeEssence))];
    return essences.filter((g) => !essences.some((h) => h !== g && mimeMatchesGlob(g, h))).sort().join('\u0000');
  }
  return arg;
}

/** Whether two phase lists accept the same engagement states, as `matchPhase` answers them: over every engaged set of
 *  the channels either names plus one neither does, each with no self channel, a self channel of its own, or one of
 *  the named ones. So `[*:initial,*:engaged]` is `[*:*]`, while `[*]` is not, since an ambient binding has no self. */
function samePhases(a: readonly PhaseAtom[], b: readonly PhaseAtom[]): boolean {
  const named = [...new Set([...a, ...b].map((x) => x.channel).filter((c) => c !== '&' && c !== '*'))];
  // Past a handful of channels the states outgrow the check; two lists unequal as sets then stay apart, which only
  // leaves a pair unfolded.
  if (named.length > MAX_NAMED_CHANNELS) return atomSet(a) === atomSet(b);
  const other = freshChannel(named, 'other');
  const self = freshChannel([...named, other], 'self');
  const channels = [...named, other, self];
  for (const selfChannel of [null, self, ...named]) {
    for (let mask = 0; mask < 1 << channels.length; mask++) {
      const engagedChannels = new Set(channels.filter((_, i) => mask & (1 << i)));
      const ctx = { selfChannel, engagedChannels };
      if (matchPhase(a, ctx) !== matchPhase(b, ctx)) return false;
    }
  }
  return true;
}

const MAX_NAMED_CHANNELS = 8;

/** A channel id none of `taken` is. */
function freshChannel(taken: readonly string[], base: string): string {
  let id = base;
  while (taken.includes(id)) id += "'";
  return id;
}

function atomSet(phases: readonly PhaseAtom[]): string {
  return [...new Set(phases.map((x) => `${x.channel}\u0000${x.phase}`))].sort().join('\u0001');
}

function withoutShift(m: ParsedModifiers): ParsedModifiers {
  const { shift: _shift, ...rest } = m;
  void _shift;
  return rest;
}
