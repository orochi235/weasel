import { getGestureDescriptor, type GestureName } from './gestures';
import { eventKeyName, keyRouteName, parseKeyRoute, type ParsedKeyRoute } from './keyRouteGrammar';
import type { ParsedRoute, PhaseAtom, ParsedModifiers, ModifierKey } from './routeGrammar';
import { parseTargetSpec } from '../ui/matchTarget';
import type { TargetSpec } from '../ui/spec';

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
  modifiers: 'Modifier keys the user must hold (`+key`) or may optionally hold (`?key`) for this route to match. `mod` is the platform key, Meta on macOS and Ctrl elsewhere, and lists that key: where it and the key\'s own entry differ, the stricter holds, so `+mod ?ctrl` requires Ctrl off macOS. Unlisted modifiers must not be held.',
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

function partitionModifiers(mods: ParsedModifiers): { required: string[]; optional: string[] } {
  const required: string[] = [];
  const optional: string[] = [];
  for (const name of MOD_ORDER) {
    const req = mods[name];
    if (req === 'required') required.push(MOD_NAMES[name]);
    else if (req === 'optional') optional.push(MOD_NAMES[name]);
  }
  return { required, optional };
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

/** What a hover route asks of the buttons. A pointer leaving the surface matches whatever is held, so the rule binds
 *  only a leave onto another target, and a leave with no target, which only the surface's own exit matches, has none. */
function heldClause(held: ParsedRoute['held'], leave: boolean, target: string | undefined): string {
  if (held === undefined) return '';
  if (held === 'optional') return leave && (target === undefined || target === '*') ? '' : ' whether or not a button is held';
  if (!leave) return ' with a button held';
  return target === undefined || target === '*' ? '' : ', with a button held unless it leaves the surface';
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

function carryOnto(target: string | undefined): string {
  if (target === undefined || target === '*') return 'onto the canvas';
  return `onto ${targetNoun(target)}`;
}

/** The gesture's arg, or undefined when it is the `'*'` wildcard — which
 *  `parseRoute` fills in for every omitted slot, so prose must not print it. */
function concreteArg(parsed: ParsedRoute): string | undefined {
  return parsed.arg === '*' ? undefined : parsed.arg;
}

/** One modifier reads as a compound verb ("Shift-clicks"); more read as a
 *  held chord ("holds Mod and Alt and drags"). */
function userDoes(required: readonly string[], verb: string): string {
  if (required.length === 0) return `the user ${verb}`;
  if (required.length === 1) return `the user ${required[0]}-${verb}`;
  return `the user holds ${joinAnd(required)} and ${verb}`;
}

const isKeyGesture = (g: GestureName): boolean => g === 'keyDown' || g === 'keyUp' || g === 'keyHeld';

/** A route's concrete arg (undefined for the `'*'` wildcard) and its
 *  modifiers; for a key gesture, the arg's key route is split, its key kept
 *  as the arg and its optional modifiers folded into the route's own. A key
 *  route that does not parse is read as the key itself. */
export function foldKeyRoute(parsed: ParsedRoute): { arg: string | undefined; modifiers: ParsedModifiers } {
  const arg = concreteArg(parsed);
  if (arg === undefined || !isKeyGesture(parsed.gesture)) return { arg, modifiers: parsed.modifiers };
  let keyRoute: ParsedKeyRoute;
  try { keyRoute = parseKeyRoute(arg); } catch { return { arg, modifiers: parsed.modifiers }; }
  const modifiers: ParsedModifiers = { ...parsed.modifiers };
  for (const m of keyRoute.optionalMods) modifiers[m] ??= 'optional';
  const named = keyRouteName(eventKeyName(keyRoute.key));
  return { arg: named === eventKeyName(keyRoute.key) ? keyRoute.key : named, modifiers };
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
    case 'contextMenu':
      return userDoes(required, `right-clicks${target}`);
    case 'longPress':
      return userDoes(required, `long-presses${target}`);
    case 'click':
      return userDoes(required, `clicks${target}`);
    case 'pointerDown':
      return userDoes(required, `presses${target}`);
    case 'hover': {
      const where = arg === 'leave' ? ` ${leftClause(parsed.target)}` : target;
      return userDoes(required, `moves the pointer${where}${heldClause(parsed.held, arg === 'leave', parsed.target)}`);
    }
    case 'doubleClick':
      return userDoes(required, `double-clicks${target}`);
    case 'drag': {
      const button = parsed.arg === '*' ? ' with any button'
        : parsed.arg === undefined ? ''
        : ` with the ${parsed.arg} button`;
      return userDoes(required, `drags${target}${button}`);
    }
    case 'drop':
      return userDoes(required, `drops ${arg ?? 'any'} content onto the canvas`);
    case 'carry':
      return userDoes(required, `carries ${arg ?? 'anything'} ${carryOnto(parsed.target)}`);
    case 'paste':
      return userDoes(required, `pastes ${arg ?? 'any'} content`);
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
  const optClause = optional.length > 0
    ? ` (${joinAnd(optional)} optional)`
    : '';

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
