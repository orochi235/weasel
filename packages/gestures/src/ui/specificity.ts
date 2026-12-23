import { isCatchAllGlob } from './ingestTypes';
import { parseTargetSpec } from './match';
import { isApplePlatform } from './platform';
import type { GestureSpec, ModSpec, PhaseSpec, TargetSpec } from './spec';
import type { PhaseAtom } from '../grammar/routeGrammar';

/** Count the physical keys a spec requires held (`true`), as `matchModifiers`
 *  resolves them for `apple`: `mod` is the same key as `meta` on a Mac and as
 *  `ctrl` elsewhere, so naming both requires one key. `'optional'`, `false`,
 *  and `undefined` do NOT discriminate — they don't count. */
function modsCount(mods: ModSpec | undefined, apple: boolean): number {
  if (!mods) return 0;
  const mod = mods.mod === true;
  let n = 0;
  if (mods.alt === true) n++;
  if (mods.ctrl === true || (mod && !apple)) n++;
  if (mods.meta === true || (mod && apple)) n++;
  if (mods.shift === true) n++;
  return n;
}

/**
 * Rank a `TargetSpec` by how much it narrows. Graduated so a target that
 * names a specific thing outranks one that only names a class of things:
 *
 *    4 — `affordance:<k>`: one named piece of chrome, which sits over any body
 *        the same press classifies, so a binding on it outranks one on that body
 *    3 — `kind:<k>:selected`: this kind AND in the selection
 *    2 — `kind:<k>`: one named kind
 *    1 — `'empty'` / `'selected-body'` / `'unselected-body'` / `{ kindOf }`
 *    0 — no target
 *
 * A predicate stays at 1 because its narrowness is unknowable statically —
 * `hit == null` and `isRotateHandle` are the same shape here.
 */
function targetRank(target: TargetSpec | undefined): number {
  if (target === undefined) return 0;
  const form = parseTargetSpec(target);
  if (form === null) return 1;
  switch (form.form) {
    case 'kind': return form.requireSelected ? 3 : 2;
    case 'affordance': return 4;
    case 'body': return 1;
    case 'predicate': return 1;
    default: {
      const _exhaustive: never = form;
      void _exhaustive;
      return 1;
    }
  }
}

function specTargetOf(spec: GestureSpec): TargetSpec | undefined {
  return 'target' in spec ? spec.target : undefined;
}

/**
 * Rank a `PhaseSpec` by how much it narrows, on the same graduated principle
 * as `targetRank`. A phase atom constrains two axes — which channel, and its
 * lifecycle state — and each may be wildcarded:
 *
 *    2 — both concrete: `{ channel: '&' | '<toolId>', phase: 'initial' }`,
 *        which is also what the bare-keyword shorthand desugars to
 *    1 — one axis wildcarded: `{ channel: '*', phase: 'engaged' }`
 *    0 — `{ channel: '*', phase: '*' }`, or no `phase` field at all
 *
 * The `*:*` case scoring 0 is the point: it matches everything `matchPhase`
 * would have matched with no spec, so grading it above an undeclared phase
 * would let a binding buy precedence with a constraint that constrains
 * nothing — CSS's `:where()` problem.
 *
 * An atom list is a union (`matchPhase` returns true when ANY atom matches),
 * so the list is as broad as its broadest atom and takes the **minimum**.
 */
function phaseRank(spec: PhaseSpec | undefined): number {
  if (spec === undefined) return 0;
  const atoms = typeof spec === 'string'
    ? [{ channel: '&', phase: spec } as PhaseAtom]
    : spec;
  if (atoms.length === 0) return 0;
  let min = 2;
  for (const a of atoms) {
    const rank = (a.channel === '*' ? 0 : 1) + (a.phase === '*' ? 0 : 1);
    if (rank < min) min = rank;
  }
  return min;
}

/**
 * Rank the filter a spec's own kind adds, on the same principle as `phaseRank`:
 * 1 for the kind's default, 2 for a value narrowing it, 0 for one widening it.
 *
 *    2 — a `wheel` or `pinch` `direction`, or drop/carry/paste `types` naming
 *        no catch-all glob (`*`, `*\/*`: the list is a union, so one of them
 *        lets everything through)
 *    0 — a `drag` on `button: '*'` (the default is the primary button alone),
 *        a `hover` with `held: 'optional'` (the default is no button held)
 */
function exactRank(spec: GestureSpec): number {
  switch (spec.kind) {
    case 'wheel':
    case 'pinch':
      return spec.direction !== undefined && spec.direction !== '*' ? 2 : 1;
    case 'drop':
    case 'carry':
    case 'paste':
      return spec.types !== undefined && spec.types.length > 0 && !spec.types.some(isCatchAllGlob)
        ? 2 : 1;
    case 'drag':
      return spec.button === '*' ? 0 : 1;
    case 'hover':
      return spec.held === 'optional' ? 0 : 1;
    default:
      return 1;
  }
}

/** CSS-style specificity tuple for a GestureSpec. Higher tuple wins under
 *  lexicographic compare. Dimensions, in order of precedence:
 *
 *    [0] target — how much the spec's target narrows; see `targetRank`.
 *    [1] mods   — count of required modifier keys (shift/alt/ctrl/meta), with
 *                 `mod` read as the key it is for `apple` (default: this
 *                 platform), as the matcher reads it. `'optional'` does NOT count.
 *    [2] phase  — how much the spec's `phase` narrows; see `phaseRank`.
 *    [3] exact  — how much the kind's own filter narrows; see `exactRank`.
 *
 *  Identical tuples fall back to registration order in the matcher's
 *  stable sort. */
export function specificity(
  spec: GestureSpec,
  apple: boolean = isApplePlatform(),
): readonly [number, number, number, number] {
  const t = targetRank(specTargetOf(spec));
  const mods = ('mods' in spec ? spec.mods : undefined) as ModSpec | undefined;
  const m = modsCount(mods, apple);
  const p = phaseRank(('phase' in spec ? spec.phase : undefined) as PhaseSpec | undefined);
  return [t, m, p, exactRank(spec)];
}
