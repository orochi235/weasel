/**
 * SMIL animation as a clip: each `<animate>`, `<set>` and `<animateTransform>` becomes a sampled
 * track named for what it moves, `<id>.<attribute>` or `<id>.transform.<type>` (`<type>.<n>` for an element's `n`th
 * of a type past its first), placed on the clip's clock by `smilLayout`. What it cannot carry is reported, never dropped silently.
 */
type Warn = (message: string) => void;
import type { Clip, ClipKey, ClipSampledTrack, ClipTimelineTrack, ClipTrack } from '@weasel-js/animator';
import { createTimes, type Interval } from './smilTime';
import { placed } from './smilLayout';
import {
  addScaled, addValues, distance, neutralOf, ownTransformValue, sameShape, smilKind, transformKeyOf, transformValue, dashesAlike,
  type SmilKind, type SmilValue,
} from './smilValues';
import { underlyingValueOf } from './underlyingValue';
import { attributeReader } from './attributeValue';
import type { TransformStack } from './smilShapes';
import { lerpPathData } from './smilPathData';
import { tagOf } from './svgTag';
import { addsOf, hrefOf, nameOf, SMIL_TAGS, smilTargetOf } from './smilElement';

/** The values one pass moves through, from `values`, or `from` / `to` / `by` against `base`. */
function passValues(el: Element, read: (raw: string) => SmilValue | null, base: SmilValue | null, warn: Warn): SmilValue[] | null {
  const raw = tagOf(el) === 'set' ? el.getAttribute('to') : el.getAttribute('values');
  if (raw !== null) {
    const list = tagOf(el) === 'set' ? [raw] : raw.split(';').map((v) => v.trim()).filter(Boolean);
    const values = list.map(read);
    if (values.length && values.every((v) => v !== null)) return values as SmilValue[];
    warn(`${nameOf(el)} has a value it cannot read: "${raw}"`);
    return null;
  }
  const attr = (name: string): SmilValue | null | undefined => {
    const v = el.getAttribute(name);
    return v === null ? undefined : read(v);
  };
  const given = attr('from');
  const to = attr('to');
  const by = attr('by');
  if (given === null || to === null || by === null) {
    warn(`${nameOf(el)} animates from or to a value it cannot read`);
    return null;
  }
  const from = given ?? base;
  if (from === null) {
    warn(`${nameOf(el)} starts from its target's own value, which the import cannot read`);
    return null;
  }
  if (to !== undefined) return from === undefined ? null : [from, to];
  const sum = by !== undefined && from !== undefined ? addValues(from, by) : null;
  if (sum === null || from === undefined) warn(`${nameOf(el)} has no values, or a by it cannot add`);
  return sum === null || from === undefined ? null : [from, sum];
}

const STEP: ClipKey['easing'] = { steps: 1 };

/** One pass's keys, from 0 to `pass` ms, by `calcMode`, `keyTimes` and `keySplines`. */
function passKeys(el: Element, values: SmilValue[], pass: number, steps: boolean, warn: Warn): ClipKey[] | null {
  const n = values.length;
  let mode = tagOf(el) === 'set' ? 'discrete' : (el.getAttribute('calcMode') ?? 'linear');
  if (steps || n === 1) mode = 'discrete';
  // A paced animation is timed by its values' distances; SMIL ignores its keyTimes.
  const given = mode === 'paced' ? undefined : el.getAttribute('keyTimes')?.split(';').map((s) => Number(s.trim()));
  let times = given ?? values.map((_, i) => (mode === 'discrete' ? i / n : i / Math.max(1, n - 1)));
  if (mode === 'paced') {
    const gaps = values.slice(1).map((v, i) => distance(values[i], v));
    const total = gaps.reduce<number>((s, g) => s + (g ?? NaN), 0);
    if (Number.isFinite(total) && total > 0) {
      times = [0];
      let run = 0;
      for (const g of gaps) {
        run += g ?? 0;
        times.push(run / total);
      }
    } else warn(`${nameOf(el)} is paced over values with no distance; it is timed evenly`);
  }
  if (times.length !== n || times.some((t) => !(t >= 0 && t <= 1))) {
    warn(`${nameOf(el)} has keyTimes that do not match its ${n} values`);
    return null;
  }
  if (times[0] !== 0 || times.some((t, i) => i > 0 && t < times[i - 1]) || (mode !== 'discrete' && times[n - 1] !== 1)) {
    warn(`${nameOf(el)} has keyTimes that do not run from 0 in order, to 1 where its values interpolate; it is not imported`);
    return null;
  }
  const splines = mode === 'spline' ? el.getAttribute('keySplines')?.split(';').map((s) => s.trim().split(/[\s,]+/).map(Number)) : undefined;
  if (splines && (splines.length !== n - 1 || splines.some((b) => b.length !== 4 || b.some((x) => !Number.isFinite(x))))) {
    warn(`${nameOf(el)} has keySplines that do not match its values`);
    return null;
  }
  const keys = values.map((value, i): ClipKey => {
    const key: ClipKey = { t: times[i] * pass, value };
    if (i > 0 && mode === 'discrete') key.easing = STEP;
    if (i > 0 && splines) key.easing = { bezier: splines[i - 1] as [number, number, number, number] };
    return key;
  });
  if (mode === 'discrete' || keys[n - 1].t < pass) keys.push({ t: pass, value: values[n - 1], ...(mode === 'discrete' ? { easing: STEP } : {}) });
  return keys;
}

/** What an animation of `el`'s target reads the target's computed value as, for `to`, `by` and `fill="remove"`. */
function baseOf(target: Element, attribute: string, read: (raw: string) => SmilValue | null): SmilValue | null {
  const own = underlyingValueOf(target, attribute);
  return own === null ? null : read(own);
}

/**
 * The tracks one animation element makes, or null, warned, where it makes none. `under` says
 * whether another animation of the same attribute of the target comes before it.
 */
function trackOf(el: Element, target: Element, at: Interval, under: boolean, key: string, warn: Warn): ClipTrack[] | null {
  const transform = tagOf(el) === 'animatetransform';
  const attribute = el.getAttribute('attributeName') ?? '';
  const type = el.getAttribute('type') ?? 'translate';
  const kind: SmilKind = transform ? 'list' : smilKind(attribute);
  const read = transform ? (raw: string): SmilValue | null => transformValue(type, raw) : attributeReader(target, attribute);
  if (!transform && attribute === '') {
    warn(`${nameOf(el)} names no attributeName`);
    return null;
  }
  const adds = addsOf(el);
  // A transform's by animation adds onto the element's own, so it starts from the type's neutral values.
  const base = !transform ? baseOf(target, attribute, read) : adds.byOnly ? neutralOf(type) : ownTransformValue(type, underlyingValueOf(target, 'transform'));
  let values = passValues(el, read, base, warn);
  if (!values) return null;
  // Of one length with the base too, so the rest the binder reads it as has the same shape.
  if (kind === 'dashes') values = dashesAlike(values, base).values;
  const steps = kind === 'string' || kind === 'display' || !sameShape(values);
  const sums = adds.sum && !steps && kind !== 'path';
  if (adds.sum && !sums) warn(`${nameOf(el)} adds to the value under it, which ${attribute} cannot be added to; it is imported replacing it`);
  if (sums && under && !transform) warn(`${nameOf(el)} adds to another animation of ${attribute || 'transform'} under it, which a clip cannot compose; it is imported adding to the attribute`);
  // The step a repeat adds: the value a pass ends on, or for a `by` animation, the `by` (its `from` is the attribute).
  const last = values[values.length - 1];
  const stride = adds.accumulate && !steps && kind !== 'path' ? (adds.byOnly ? addScaled(kind, last, values[0], -1) : last) : null;
  if (stride !== null && !Number.isFinite(at.end)) warn(`${nameOf(el)} accumulates over a repeat that never ends; each repeat is imported from its first value`);
  if (sums && !transform && !adds.byOnly) {
    // Added onto the attribute here (a by animation's values start there already); an added transform is composed onto the element's own by the binder.
    if (base === null) warn(`${nameOf(el)} adds to a ${attribute} the import cannot read; it is imported replacing it`);
    else values = values.map((v) => addScaled(kind, base, v) ?? v);
  }
  let rest: SmilValue | null = null;
  if (el.getAttribute('fill') !== 'freeze' && Number.isFinite(at.end)) {
    // A transform lets go to the element's own: an added one adds nothing, and an empty list unsets a replacing one.
    rest = !transform ? base : sums ? neutralOf(type) : [];
    if (rest === null) warn(`${nameOf(el)} lets go at its end, and its target has no ${attribute} of its own to go back to; it holds its last value`);
  }
  if (kind === 'dashes') ({ values, rest } = dashesAlike(values, rest));
  const keys = passKeys(el, values, at.pass, steps, warn);
  if (!keys) return null;
  const step = stride === null || !Number.isFinite(at.end) ? undefined : (v: SmilValue, n: number) => addScaled(kind, v, stride, n) ?? v;
  const track: Omit<ClipSampledTrack, 'keys'> = { kind: 'sampled', label: nameOf(el), target: `${target.id}.${transform ? `transform.${key}` : attribute}` };
  if (kind === 'path' && !steps) track.interpolate = 'svg-path';
  return placed(track, { keys, lerps: !steps, interpolate: kind === 'path' ? lerpPathData : undefined, step, rest }, at, nameOf(el), warn);
}

/** One `<animateTransform>` the clip took: its type, whether it adds, the key its tracks move, and when it begins. */
interface Taken { type: string; sum: boolean; key: string; begin: number }

/**
 * Each element's `<animateTransform>`s in `taken`, ordered as SMIL prioritizes them: by begin, then document order.
 * Each is entered in `stacks` in that order, and a track moving one whose key that order renumbers is renamed.
 */
function stackByBegin(taken: ReadonlyMap<Element, Taken[]>, stacks: Map<Element, TransformStack>, tracks: readonly ClipTrack[]): void {
  const renamed = new Map<string, string>();
  for (const [target, list] of taken) {
    const ordered = [...list].sort((a, b) => a.begin - b.begin);
    const counts = new Map<string, number>();
    for (const t of ordered) {
      const n = (counts.get(t.type) ?? 0) + 1;
      counts.set(t.type, n);
      const key = transformKeyOf(t.type, n);
      if (key !== t.key) renamed.set(`${target.id}.transform.${t.key}`, `${target.id}.transform.${key}`);
    }
    stacks.set(target, ordered.map(({ type, sum }) => ({ type, sum })));
  }
  if (renamed.size === 0) return;
  const rename = (list: readonly ClipTrack[]): void => {
    for (const t of list) {
      if (t.kind === 'timeline') rename(t.timeline.tracks);
      else if (t.kind === 'sampled' && t.target !== undefined) t.target = renamed.get(t.target) ?? t.target;
    }
  };
  rename(tracks);
}

/**
 * The document's SMIL as a clip, or undefined where it has none. An animated element without an
 * `id` is given one, `smil-1` and on, so its node and its tracks name each other; read this before
 * the nodes are. Each element a track moves is entered in `targets` with what it moves: an attribute, or `transform`,
 * and in `stacks` with the `<animateTransform>`s of it the clip takes, by begin and then document order, as SMIL
 * prioritizes them.
 * Where every animation repeats forever from 0 on one period, the clip loops on it; otherwise each
 * that repeats forever is a nested timeline looping its own pass, and the clip plays for good.
 */
export function readSmil(
  root: Element, warn: Warn, targets?: Map<Element, Set<string>>, stacks = new Map<Element, TransformStack>(),
): Clip | undefined {
  const doc = root.ownerDocument;
  const elements = Array.from(root.getElementsByTagName('*')).filter((el) => SMIL_TAGS.includes(tagOf(el)));
  if (elements.length === 0) return undefined;
  const times = createTimes(doc, warn);
  let minted = 0;
  const made: { tracks: ClipTrack[]; at: Interval }[] = [];
  const animated = new Set<string>();
  const taken = new Map<Element, Taken[]>();
  for (const el of elements) {
    if (tagOf(el) === 'animatemotion') {
      warn(`${nameOf(el)} moves along a path, which the import does not carry yet`);
      continue;
    }
    const target = smilTargetOf(el);
    if (!target || target === root) {
      warn(hrefOf(el)?.startsWith('#') === false ? `${nameOf(el)} names an element outside this document; it is not imported` : `${nameOf(el)} has no element to animate`);
      continue;
    }
    if (!target.id) {
      do target.id = `smil-${++minted}`; while (doc.querySelectorAll(`[id="${target.id}"]`).length > 1);
    }
    const at = times(el);
    if (!at) continue;
    const transform = tagOf(el) === 'animatetransform';
    const moves = `${target.id}\u0000${transform ? 'transform' : el.getAttribute('attributeName')}`;
    const type = el.getAttribute('type') ?? 'translate';
    const stack = taken.get(target) ?? [];
    const key = transformKeyOf(type, stack.filter((e) => e.type === type).length + 1);
    const tracks = trackOf(el, target, at, animated.has(moves), key, warn);
    animated.add(moves);
    if (!tracks) continue;
    made.push({ tracks, at });
    if (transform) taken.set(target, [...stack, { type, sum: addsOf(el).sum, key, begin: at.begin }]);
    if (targets) targets.set(target, (targets.get(target) ?? new Set<string>()).add(tagOf(el) === 'animatetransform' ? 'transform' : el.getAttribute('attributeName') ?? ''));
  }
  if (made.length === 0) return undefined;
  stackByBegin(taken, stacks, made.flatMap(({ tracks }) => tracks));
  const [first] = made;
  const endless = ({ at }: (typeof made)[number]): boolean => !Number.isFinite(at.end) && Number.isFinite(at.pass);
  if (made.every((m) => endless(m) && m.at.begin === 0 && m.at.pass === first.at.pass)) {
    // Each is one looping nested timeline; the clip loops their one pass itself.
    return { version: 1, tracks: made.flatMap(({ tracks }) => (tracks[0] as ClipTimelineTrack).timeline.tracks), loop: true, duration: first.at.pass };
  }
  return { version: 1, tracks: made.flatMap(({ tracks }) => tracks), ...(made.some(endless) ? { duration: null } : {}) };
}
