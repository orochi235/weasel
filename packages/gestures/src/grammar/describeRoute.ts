import { getGestureDescriptor, type GestureName } from './gestures';
import { foldKeyRoute } from './keyRouteGrammar';
import { decodeMimeList } from './routeEscape';
import type { ParsedRoute, PhaseAtom, ParsedModifiers, ModifierKey } from './routeGrammar';
import { parseTargetSpec } from '../ui/matchTarget';
import type { ModSpec, TargetSpec } from '../ui/spec';
import { modRequirements, type KeyRequirements } from '../ui/match';
import { isCatchAllGlob, mimeEssence, mimeMatchesGlob } from '../ui/ingestTypes';

const MOD_NAMES: Record<ModifierKey, string> = {
  mod: 'Mod', shift: 'Shift', alt: 'Alt', ctrl: 'Ctrl', meta: 'Meta',
};
const MOD_ORDER: readonly ModifierKey[] = ['mod', 'shift', 'alt', 'ctrl', 'meta'];

/** Glossary for route-vocabulary terms surfaced by `describeRouteParts`.
 *  Exposed so docs / inspector UIs can render the same definitions. */
export const ROUTE_TERMS = {
  idle: 'Not in the middle of a drag or other synchronous operation.',
  'mid-gesture': 'In the middle of a drag or other synchronous operation.',
} as const;

/** Per-field explanations for the slots of a parsed route. Exposed so
 *  inspector UIs / docs can describe what each setting in a route table
 *  means without duplicating prose. */
export const ROUTE_FIELD_DEFINITIONS = {
  phases: 'Which lifecycle stage(s) a channel must be in for this route to fire. `initial` = the channel is idle; `engaged` = the channel is mid-gesture; `*` = any phase. The channel is the binding\'s own tool (`&`), any tool (`*`), or a named tool id.',
  gesture: 'The class of input event that triggers this route: a click, a drag, a keystroke, a wheel turn, content dropped or pasted, and so on.',
  arg: 'Sub-class of the gesture: the button of a drag, the direction of a wheel or pinch, the key of a keystroke, the finger count of a multitouch, the MIME globs of a drop, carry or paste, whether a hover moves or leaves. Other gestures have no arg slot.',
  target: 'Which hit-test result the gesture must land on. `*` matches any target; `empty` matches the empty canvas; `selected-body` and `unselected-body` match the body of a selected or unselected node; `kind:<kind>` matches a node of that kind, and `kind:<kind>:selected` only a selected one; `affordance:<kind>` matches an affordance such as a resize handle.',
  modifiers: 'Modifier keys the user must hold (`+key`) or may optionally hold (`?key`) for this route to match. `mod` is the platform key, Meta on macOS and Ctrl elsewhere, and lists that key: where it and the key\'s own entry differ, the stricter holds, so `+mod ?ctrl` requires Ctrl off macOS. Unlisted modifiers must not be held, except the modifier a key route\'s own key is: pressing Shift sets Shift, so `keyHeld(Shift)` and `keyDown(Shift)` match with it held.',
} as const;

/** The slots of a parsed route that `ROUTE_FIELD_DEFINITIONS` explains. */
export type RouteFieldName = keyof typeof ROUTE_FIELD_DEFINITIONS;

/** The route-vocabulary terms `ROUTE_TERMS` defines. */
export type RouteTermLabel = keyof typeof ROUTE_TERMS;

/** A part of a structured route description. `string` parts are plain prose;
 *  `term` parts carry a glossary lookup so renderers can attach tooltips. */
export type RouteDescriptionPart =
  | string
  | { kind: 'term'; label: RouteTermLabel; definition: string };

function term(label: RouteTermLabel): RouteDescriptionPart {
  return { kind: 'term', label, definition: ROUTE_TERMS[label] };
}

function joinAnd(parts: readonly string[]): string {
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

/** The physical key a modifier name stands for on a platform: `mod` is Meta on Apple platforms and Ctrl elsewhere. */
function physicalKey(name: ModifierKey, apple: boolean): keyof KeyRequirements {
  if (name === 'mod') return apple ? 'meta' : 'ctrl';
  return name;
}

/** The required modifiers by name, and the optional ones grouped by where they really are optional. A name and `mod`
 *  can name one physical key, the stronger requirement winning (`modRequirements`), so `+mod ?ctrl` leaves Ctrl
 *  optional on macOS only. */
function partitionModifiers(mods: ParsedModifiers): { required: string[]; optional: string } {
  const spec: ModSpec = {};
  for (const name of MOD_ORDER) if (mods[name]) spec[name] = mods[name] === 'required' ? true : 'optional';
  const onMac = modRequirements(spec, true);
  const offMac = modRequirements(spec, false);
  const required: string[] = [];
  const everywhere: string[] = [];
  const macOnly: string[] = [];
  const offMacOnly: string[] = [];
  for (const name of MOD_ORDER) {
    const req = mods[name];
    if (req === 'required') required.push(MOD_NAMES[name]);
    if (req !== 'optional') continue;
    const mac = onMac[physicalKey(name, true)] === 'optional';
    const other = offMac[physicalKey(name, false)] === 'optional';
    if (mac && other) everywhere.push(MOD_NAMES[name]);
    else if (mac) macOnly.push(MOD_NAMES[name]);
    else if (other) offMacOnly.push(MOD_NAMES[name]);
  }
  const groups = [
    everywhere.length > 0 ? `${joinAnd(everywhere)} optional` : '',
    macOnly.length > 0 ? `${joinAnd(macOnly)} optional on macOS` : '',
    offMacOnly.length > 0 ? `${joinAnd(offMacOnly)} optional off macOS` : '',
  ].filter((g) => g !== '');
  return { required, optional: groups.join('; ') };
}

function withArticle(noun: string): string {
  return /^[aeiou]/i.test(noun) ? `an ${noun}` : `a ${noun}`;
}

/** A route's target as a noun phrase: `kind:rect:selected` is "a selected rect". */
function targetNoun(target: string): string {
  const form = parseTargetSpec(target as TargetSpec);
  if (form === null) return withArticle(target);
  switch (form.form) {
    case 'body':
      return form.body === 'empty' ? 'empty canvas'
        : form.body === 'selected-body' ? 'a selected node' : 'an unselected node';
    case 'kind':
      return withArticle(form.requireSelected ? `selected ${form.kind}` : form.kind);
    case 'affordance':
      return `the ${form.kind} affordance`;
    case 'predicate':
      return withArticle(target);
  }
}

/** What a pointer leaves: the hover target, or with none the surface itself. */
function leftClause(target: string | undefined): string {
  if (target === undefined || target === '*') return 'off the surface';
  return `off ${targetNoun(target)}`;
}

/**
 * What a hover route asks of the buttons, as matchSpec's hover arm reads it. A move is never off a view, so its rule
 * always binds: absent `held` no button may be held, `?held` either, `+held` one must be. A leave off a concrete target
 * matches whatever is held once the pointer leaves the view (an `off` event, which skips the rule; one crossing into
 * another view of the surface is one too), so the rule binds only a leave within the view. A leave with no target,
 * which only the surface's own exit matches, has no button clause.
 */
function moveHeldClause(held: ParsedRoute['held']): string {
  if (held === 'optional') return ' whether or not a button is held';
  return held === 'required' ? ' with a button held' : ' with no button held';
}

function leaveHeldClause(held: ParsedRoute['held'], target: string | undefined): string {
  if (target === undefined || target === '*') return '';
  if (held === 'optional') return ' whether or not a button is held';
  return held === 'required' ? ', with a button held unless it leaves the view' : ', with no button held unless it leaves the view';
}

/** A hover route's verb phrase over each motion: moving on its target, moving off it, or `*`, both. */
function hoverClause(parsed: ParsedRoute, target: string): string {
  const off = `moves the pointer ${leftClause(parsed.target)}${leaveHeldClause(parsed.held, parsed.target)}`;
  if (parsed.arg === 'leave') return off;
  const on = `moves the pointer${target}${moveHeldClause(parsed.held)}`;
  if (parsed.arg !== '*') return on;
  if (parsed.target === undefined || parsed.target === '*') return `${on}, or ${leftClause(parsed.target)}`;
  // A move anywhere on the target takes the move arm, not only one crossing onto it.
  if (parsed.held === 'optional') return `moves the pointer on or off ${targetNoun(parsed.target)}${moveHeldClause(parsed.held)}`;
  return `${on}, or off it${leaveHeldClause(parsed.held, parsed.target)}`;
}

function phaseAtomParts({ channel, phase }: PhaseAtom): RouteDescriptionPart[] {
  if (channel === '*' && phase === 'initial') return ['no tool is ', term('mid-gesture')];
  const subject = channel === '&' ? 'the tool'
    : channel === '*' ? 'any tool'
    : `the ${channel} tool`;
  if (phase === 'initial') return [`${subject} is `, term('idle')];
  if (phase === 'engaged') return [`${subject} is `, term('mid-gesture')];
  return [`${subject} is in any phase`];
}

/** Whether an atom matches whatever state the tools are in: any phase of a channel other than the binding's own,
 *  which a binding that belongs to no tool lacks. */
const unrestricted = (a: PhaseAtom): boolean => a.phase === '*' && a.channel !== '&';

/** The `, while …` clause of a description, or nothing for a phase list that never restricts the route. */
function phasesParts(phases: readonly PhaseAtom[]): RouteDescriptionPart[] {
  if (phases.some(unrestricted)) return [];
  const out: RouteDescriptionPart[] = [', while '];
  phases.forEach((p, i) => {
    if (i > 0) out.push(' or ');
    out.push(...phaseAtomParts(p));
  });
  return out;
}

function targetClause(target: string | undefined, hasTarget: boolean): string {
  if (!hasTarget || target === undefined) return '';
  if (target === '*') return ' anywhere';
  return ` on ${targetNoun(target)}`;
}

/** A MIME list arg as prose, naming what the matcher accepts: each glob's essence, its parameters dropped (in the
 *  glob's own case, which the matcher ignores), one or another, leaving out a glob another one covers. A list holding a
 *  catch-all is `undefined`, any content. */
function mimeNoun(arg: string | undefined): string | undefined {
  if (arg === undefined) return undefined;
  const globs = decodeMimeList(arg);
  if (globs.some(isCatchAllGlob)) return undefined;
  const kept: string[] = [];
  for (const glob of globs) {
    const essence = glob.split(';', 1)[0]!.trim();
    if (!kept.some((k) => mimeEssence(k) === mimeEssence(essence))) kept.push(essence);
  }
  return joinOr(kept.filter((g) => !kept.some((h) => h !== g && mimeMatchesGlob(g, h) && !mimeMatchesGlob(h, g))));
}

function joinOr(parts: readonly string[]): string {
  if (parts.length <= 2) return parts.join(' or ');
  return `${parts.slice(0, -1).join(', ')}, or ${parts[parts.length - 1]}`;
}

/** Where a carry is taken, as `matchArrival` takes one: as it comes over, or over a target as it moves there too, and
 *  on release if nothing took it sooner. */
function carryOnto(target: string | undefined): string {
  const release = ', or releases it there if nothing took it sooner';
  if (target === undefined || target === '*') return `onto the canvas${release}`;
  return `onto or over ${targetNoun(target)}${release}`;
}

/** One modifier reads as a compound verb ("Shift-clicks"); more read as a
 *  held chord ("holds Mod and Alt and drags"). */
function userDoes(required: readonly string[], verb: string): string {
  if (required.length === 0) return `the user ${verb}`;
  if (required.length === 1) return `the user ${required[0]}-${verb}`;
  return `the user holds ${joinAnd(required)} and ${verb}`;
}

function actionClause(parsed: ParsedRoute, arg: string | undefined, required: readonly string[]): string {
  const desc = getGestureDescriptor(parsed.gesture as GestureName);
  const target = targetClause(parsed.target, desc.hasTarget);

  switch (parsed.gesture) {
    case 'keyDown':
    case 'keyUp':
    case 'keyHeld': {
      const verb = parsed.gesture === 'keyDown' ? 'presses'
        : parsed.gesture === 'keyUp' ? 'releases'
        : 'holds';
      const key = arg ?? 'any key';
      return required.length > 0
        ? `the user holds ${joinAnd(required)} and ${verb} ${key}`
        : `the user ${verb} ${key}`;
    }
    case 'wheel': {
      const direction = arg === 'up' ? ' up'
        : arg === 'down' ? ' down'
        : '';
      return userDoes(required, `scrolls${direction}${target}`);
    }
    case 'pinch': {
      const direction = arg === 'in' ? ' in'
        : arg === 'out' ? ' out'
        : '';
      return userDoes(required, `pinches${direction}${target}`);
    }
    case 'multiTouch':
      return userDoes(required, `touches with ${arg ?? 'multiple'} fingers`);
    case 'multiTouchTap':
      return userDoes(required, `taps with ${arg ?? 'multiple'} fingers`);
    // Every source of the gesture must meet the modifiers and the target, so both attach to the one verb its sources
    // are the means of.
    case 'contextMenu': {
      const lead = required.length > 0 ? `the user holds ${joinAnd(required)} and` : 'the user';
      return `${lead} opens a context menu${target} by right-clicking, pressing the ContextMenu key, or long-pressing where nothing else takes it`;
    }
    case 'longPress':
      return userDoes(required, `long-presses${target}`);
    case 'click':
      return userDoes(required, `clicks${target}`);
    case 'pointerDown':
      return userDoes(required, `presses${target}`);
    case 'hover':
      return userDoes(required, hoverClause(parsed, target));
    case 'doubleClick':
      return userDoes(required, `double-clicks${target}`);
    case 'drag': {
      const button = parsed.arg === '*' ? ' with any button'
        : parsed.arg === undefined ? ''
        : ` with the ${parsed.arg} button`;
      return userDoes(required, `drags${target}${button}`);
    }
    case 'drop':
      return userDoes(required, `drops ${mimeNoun(arg) ?? 'any'} content onto the canvas`);
    case 'carry':
      return userDoes(required, `carries ${mimeNoun(arg) ?? 'anything'} ${carryOnto(parsed.target)}`);
    case 'paste':
      return userDoes(required, `pastes ${mimeNoun(arg) ?? 'any'} content`);
  }
}

/** Sentence-shaping options for `describeRoute` and `describeRouteParts` —
 *  set both false to embed the description inside a larger sentence. */
export interface DescribeRouteOptions {
  /** Capitalize the first letter of the result. Default true. */
  capitalize?: boolean;
  /** Trailing period. Default true. */
  period?: boolean;
}

/** Structured description of when a parsed route fires. Returns an array of
 *  prose strings interspersed with `term` parts (e.g. `idle`, `mid-gesture`)
 *  so React-based renderers can attach hover-definition tooltips. Use
 *  `describeRoute()` for a plain-string version. */
export function describeRouteParts(
  parsed: ParsedRoute,
  opts: DescribeRouteOptions = {},
): readonly RouteDescriptionPart[] {
  const { capitalize = true, period = true } = opts;
  const { arg, modifiers } = foldKeyRoute(parsed);
  const { required, optional } = partitionModifiers(modifiers);
  const action = actionClause(parsed, arg, required);
  const optClause = optional ? ` (${optional})` : '';

  const parts: RouteDescriptionPart[] = [];
  const head = `fires when ${action}`;
  parts.push(capitalize ? head.charAt(0).toUpperCase() + head.slice(1) : head);
  parts.push(...phasesParts(parsed.phases));
  if (optClause) parts.push(optClause);
  if (period) parts.push('.');
  return mergeAdjacentStrings(parts);
}

/** Plain-spoken English summary of when a parsed route fires. Intended for
 *  developer-facing documentation. Term parts collapse to their label only
 *  (e.g. `idle`); use `describeRouteParts()` if you want to expose the
 *  glossary definitions in your renderer. */
export function describeRoute(parsed: ParsedRoute, opts: DescribeRouteOptions = {}): string {
  return describeRouteParts(parsed, opts)
    .map((p) => (typeof p === 'string' ? p : p.label))
    .join('');
}

function mergeAdjacentStrings(parts: readonly RouteDescriptionPart[]): RouteDescriptionPart[] {
  const out: RouteDescriptionPart[] = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (typeof p === 'string' && typeof last === 'string') out[out.length - 1] = last + p;
    else out.push(p);
  }
  return out;
}
