import { sameList } from '@weasel-js/registry';
import { foldKeyRoute } from './keyRouteGrammar';
import { VALID_MOD_NAMES } from './modifierNames';
import { formatRoute, parseRoute, type ParsedModifiers, type ParsedRoute, type PhaseAtom } from './routeGrammar';

/** Visual-collapse pass: given a list of route strings, fold pairs that
 *  differ ONLY in `shift` presence (one has `+shift`, the other doesn't,
 *  everything else identical) into a single route with `?shift`. A key
 *  route's optional modifiers count as the route's own, so
 *  `keyDown(a?alt)` and `keyDown(a) ?alt +shift` are such a pair.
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
  if (a.folded.arg !== b.folded.arg) return false;
  if (a.p.target !== b.p.target) return false;
  if (!samePhases(a.p.phases, b.p.phases)) return false;
  // Exactly one must have shift required; the other must lack shift.
  const aShift = a.folded.modifiers.shift;
  const bShift = b.folded.modifiers.shift;
  if ((aShift === 'required') === (bShift === 'required')) return false;
  if (aShift === 'optional' || bShift === 'optional') return false;
  // Every other modifier must match exactly.
  return VALID_MOD_NAMES.every((name) => name === 'shift' || a.folded.modifiers[name] === b.folded.modifiers[name]);
}

function samePhases(a: readonly PhaseAtom[], b: readonly PhaseAtom[]): boolean {
  return sameList(a, b, (x, y) => x.channel === y.channel && x.phase === y.phase);
}

function withoutShift(m: ParsedModifiers): ParsedModifiers {
  const { shift: _shift, ...rest } = m;
  void _shift;
  return rest;
}
