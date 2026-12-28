/**
 * SMIL animation as a clip: each `<animate>`, `<set>`, `<animateTransform>` and `<animateMotion>` becomes a sampled
 * track named for what it moves, `<id>.<attribute>`, `<id>.transform.<type>` (`<type>.<n>` for an element's `n`th
 * of a type past its first) or `<id>.transform.motion`, placed on the clip's clock by `smilLayout`. What it cannot carry is reported, never dropped silently.
 */
type Warn = (message: string) => void;
import type { Clip, ClipKey, ClipSampledTrack, ClipTimelineTrack, ClipTrack } from '@weasel-js/animator';
import { createTimes, type Interval } from './smilTime';
import { FOREVER, placed } from './smilLayout';
import {
  addScaled, addValues, distance, neutralOf, ownTransformValue, sameShape, smilKind, STACKS, transformKeyOf, transformValue, dashesAlike,
  type SmilKind, type SmilValue,
} from './smilValues';
import { overshoots, weighed } from './weighed';
import { underlyingValueOf } from '../cascade/underlyingValue';
import { attributeReader } from './attributeValue';
import { switchedHalfway, switchesOf } from './dashSwitch';
import type { TransformStack } from './smilShapes';
import { lerpPathData } from './smilPathData';
import { lastKeyOf, revealBeneath, type Layer } from './smilLetGo';
import { inheritedEntries, type SmilEntry } from './smilInherits';
import { tagOf } from '../read/svgTag';
import { elementNamer, idOf } from '../read/elementId';
import { readNumbers } from '../geometry/transform';
import { addsOf, hrefOf, nameOf, SMIL_TAGS, smilTargetOf } from './smilElement';
import { motionPathKeys, motionPathOf, motionTurnOf, readPoint, turned } from './smilMotion';

type ReadValue = (raw: string) => SmilValue | null;

/** The values one pass moves through, from `values`, or `from` / `to` / `by` against `base`; `readBy` reads the `by`. */
function passValues(el: Element, read: ReadValue, readBy: ReadValue, base: SmilValue | null, warn: Warn): SmilValue[] | null {
  const raw = tagOf(el) === 'set' ? el.getAttribute('to') : el.getAttribute('values');
  if (raw !== null) {
    const list = tagOf(el) === 'set' ? [raw] : raw.split(';').map((v) => v.trim()).filter(Boolean);
    const values = list.map(read);
    if (values.length && values.every((v) => v !== null)) return values as SmilValue[];
    warn(`${nameOf(el)} has a value it cannot read: "${raw}"`);
    return null;
  }
  const attr = (name: string, read: ReadValue): SmilValue | null | undefined => {
    const v = el.getAttribute(name);
    return v === null ? undefined : read(v);
  };
  const given = attr('from', read);
  const to = attr('to', read);
  const by = attr('by', readBy);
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
  const declared = tagOf(el) === 'set' ? 'discrete' : (el.getAttribute('calcMode') ?? (tagOf(el) === 'animatemotion' ? 'paced' : 'linear'));
  const mode = steps || n === 1 ? 'discrete' : declared;
  // SMIL times a paced animation by its values' distances, whatever keyTimes it gives, and a <set> has none.
  const given = declared === 'paced' || tagOf(el) === 'set' ? undefined : el.getAttribute('keyTimes')?.split(';').map((s) => Number(s.trim()));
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
  // One value has no segments to ease.
  const splines = declared === 'spline' && n > 1 ? (el.getAttribute('keySplines') ?? '').split(';').map((s) => readNumbers(s) ?? []) : undefined;
  if (splines && (splines.length !== n - 1 || splines.some((b) => b.length !== 4))) {
    warn(`${nameOf(el)} has keySplines that do not match its values`);
    return null;
  }
  const keys = values.map((value, i): ClipKey => {
    const key: ClipKey = { t: times[i] * pass, value };
    if (i > 0 && mode === 'discrete') key.easing = STEP;
    if (i > 0 && mode === 'spline' && splines) key.easing = { bezier: splines[i - 1] as [number, number, number, number] };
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

/** How one interval of an animation lays over the others of its target's attribute. */
interface Stack {
  /** Whether others animate the attribute, or this one more than once: it is then composited onto them. */
  shared: boolean;
  /** When the last of them ends, which a frozen one holds its value until. */
  hold: number;
  /** When this one begins again, where it does. */
  next: number | null;
}

/** `v` with every number 0. */
const zeroOf = (v: SmilValue): SmilValue => (typeof v === 'number' ? 0 : Array.isArray(v) ? v.map(() => 0) : v);

/** `a` less `b`, for values that add; `a` where they do not. Not held to a color's range. */
const less = (a: SmilValue, b: SmilValue): SmilValue => addValues(a, typeof b === 'number' ? -b : Array.isArray(b) ? b.map((x) => -x) : b) ?? a;

/**
 * The tracks one interval of an animation element makes, or null, warned, where it makes none. Where `stack` says
 * others animate the same attribute, it replaces them or adds onto them, frozen holds its value as long as they play,
 * and lets go where it begins again.
 */
function trackOf(el: Element, target: Element, at: Interval, stack: Stack, key: string, warn: Warn): Made | null {
  // A motion moves the element in its parent's space, outside its transform: the binder composes it there.
  const motion = tagOf(el) === 'animatemotion';
  const transform = motion || tagOf(el) === 'animatetransform';
  const attribute = el.getAttribute('attributeName') ?? '';
  const type = motion ? 'motion' : (el.getAttribute('type') ?? 'translate');
  const kind: SmilKind = transform ? 'list' : smilKind(attribute);
  const adds = addsOf(el);
  const readerOf = (change: boolean): ReadValue => (motion ? readPoint : transform ? (raw) => transformValue(type, raw) : attributeReader(target, attribute, change));
  const read = readerOf(adds.sum);
  const turn = motion ? motionTurnOf(el, warn) : null;
  const along = motion ? motionPathOf(el) : null;
  if (!transform && attribute === '') {
    warn(`${nameOf(el)} names no attributeName`);
    return null;
  }
  // A transform's by animation adds onto the element's own, so it starts from the type's neutral values.
  const base = !transform ? baseOf(target, attribute, read) : adds.byOnly || motion ? neutralOf(type) : ownTransformValue(type, underlyingValueOf(target, 'transform'));
  const alongKeys = along === null ? null : motionPathKeys(el, along, at.pass, warn, (points) => passKeys(el, points, at.pass, false, warn));
  if (along !== null && !alongKeys) return null;
  if (motion && along === null && el.hasAttribute('keyPoints')) warn(`${nameOf(el)} sets keyPoints over values rather than a path, which the import does not carry; it moves through its values by keyTimes`);
  let values = alongKeys ? alongKeys.map((k) => k.value as number[]) : passValues(el, read, el.hasAttribute('by') ? readerOf(true) : read, base, warn);
  if (!values) return null;
  // A turned motion holds its angle beside its point: a fixed one, or one a face writes.
  if (turn) values = values.map((v) => turned(v as number[], turn));
  // Of one length with the base too, so the rest the binder reads it as has the same shape.
  const switches = switchesOf(kind, values);
  if (kind === 'dashes') values = dashesAlike(values, base).values;
  const steps = kind === 'string' || kind === 'display' || !sameShape(values);
  const sums = adds.sum && !steps && kind !== 'path';
  if (adds.sum && !sums) warn(`${nameOf(el)} adds to the value under it, which ${attribute} cannot be added to; it is imported replacing it`);
  // An added transform is composed onto the element's own by the binder, and the binder stacks an element's transforms.
  const composite = stack.shared && (!transform || motion) ? (sums && STACKS.has(kind) ? 'add' : 'replace') : undefined;
  if (stack.shared && sums && composite === 'replace') warn(`${nameOf(el)} adds a ${attribute} onto another animation of it, which the import cannot sum for a ${kind}; it is imported replacing it`);
  const toOnly = tagOf(el) !== 'set' && el.hasAttribute('to') && !el.hasAttribute('from') && !el.hasAttribute('values');
  // Over another, a to animation runs from what that shows: its value stands at the `to` and its weight goes from 0 to 1.
  const mixes = composite === 'replace' && toOnly && !motion && !steps && (STACKS.has(kind) || kind === 'color');
  if (composite && toOnly && !mixes) warn(`${nameOf(el)} animates to a value from what another animation of ${attribute} shows, which the import cannot blend it with; it is imported from the attribute's own`);
  // The step a repeat adds: the value a pass ends on, or for a `by` animation, the `by` (its `from` is the attribute).
  const last = values[values.length - 1];
  let stride = adds.accumulate && !steps && kind !== 'path' && !mixes ? (adds.byOnly ? addScaled(kind, last, values[0], -1) : last) : null;
  // A repeat moves on along the path, never further round.
  if (turn && stride !== null) stride = [...(stride as number[]).slice(0, 2), 0];
  const stair = stride !== null && !Number.isFinite(at.end) && !transform && STACKS.has(kind)
    ? (n: number): SmilValue => addScaled(kind, zeroOf(stride), stride, n) ?? stride
    : undefined;
  if (stride !== null && !Number.isFinite(at.end) && !stair) warn(`${nameOf(el)} accumulates over a repeat that never ends, which the import carries for numbers and lists alone; each repeat is imported from its first value`);
  if (sums && !transform) {
    if (composite === 'add') {
      // Added onto whatever the animations under it show, it holds what it adds: a by animation's values start at the attribute.
      if (adds.byOnly && base !== null) values = values.map((v) => less(v, base));
    } else if (base === null) warn(`${nameOf(el)} adds to a ${attribute} the import cannot read; it is imported replacing it`);
    // Added onto the attribute here (a by animation's values start there already).
    else if (!adds.byOnly) values = values.map((v) => addScaled(kind, base, v) ?? v);
  }
  let rest: SmilValue | null = null;
  let restAt: number | undefined;
  let hold: number | undefined;
  if (Number.isFinite(at.end)) {
    const freeze = el.getAttribute('fill') === 'freeze';
    // A transform lets go to the element's own: an added one adds nothing, and an empty list unsets a replacing one.
    const letGo = composite === 'add' ? zeroOf(values[0]) : transform ? (sums && !motion ? neutralOf(type) : []) : base;
    if (!freeze || stack.next !== null) {
      rest = letGo;
      restAt = freeze ? stack.next! : at.end;
      if (rest === null) warn(`${nameOf(el)} lets go at its end, and its target has no ${attribute} of its own to go back to; it holds its last value`);
    } else if (composite) hold = Number.isFinite(stack.hold) ? stack.hold : FOREVER;
  }
  if (kind === 'dashes') ({ values, rest } = dashesAlike(values, rest));
  const held = values;
  const shares = mixes ? passKeys(el, [0, 1], at.pass, steps, warn) : null;
  if (mixes && !shares) return null;
  if (shares?.some((k) => overshoots(k.easing))) warn(`${nameOf(el)} animates to a value from what another animation of ${attribute} shows by an easing that overshoots, which the import holds at either end`);
  const paced = shares ? shares.map((k) => ({ ...k, value: held[1] })) : alongKeys ? alongKeys.map((k, i) => ({ ...k, value: held[i] })) : passKeys(el, held, at.pass, steps, warn);
  if (!paced) return null;
  const keys = switchedHalfway(paced, switches);
  const step = stride === null || !Number.isFinite(at.end) ? undefined : (v: SmilValue, n: number) => addScaled(kind, v, stride, n) ?? v;
  const track: Omit<ClipSampledTrack, 'keys'> = { kind: 'sampled', label: nameOf(el), target: `${idOf(target)}.${transform ? `transform.${key}` : attribute}` };
  if (kind === 'path' && !steps) track.interpolate = 'svg-path';
  if (composite) track.composite = composite;
  if (alongKeys) track.pace = 'stop';
  if (turn && 'face' in turn) track.face = turn.face === 0 ? {} : { offset: turn.face };
  const pass = { keys, lerps: !steps, interpolate: kind === 'path' ? lerpPathData : undefined, step, rest, restAt, hold, stair, ...(alongKeys ? { pace: 'stop' as const } : {}) };
  const tracks = placed(track, pass, at, nameOf(el), warn);
  const end = lastKeyOf(tracks);
  // It lets go to a value of its own, which it shows whole.
  const weights = shares && placed(track, { ...pass, keys: shares, rest: rest === null ? null : 1 }, at, nameOf(el), () => {});
  return {
    tracks: weights ? weighed(tracks, weights) : tracks, ...(composite ? { composite } : {}),
    ...(rest !== null ? { letGo: end } : hold !== undefined ? { frozen: end?.value as SmilValue } : {}),
    ...(weights && hold !== undefined ? { share: lastKeyOf(weights)?.value as number } : {}),
  };
}

/** The tracks one interval of an animation makes, how they composite, and the key it lets go by or the value it
 *  freezes on. */
type Made = Pick<Layer, 'composite' | 'letGo' | 'frozen' | 'share'> & { tracks: ClipTrack[] };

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
      if (key !== t.key) renamed.set(`${idOf(target)}.transform.${t.key}`, `${idOf(target)}.transform.${key}`);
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
 * `id` is given a name, `smil-1` and on, so its node and its tracks name each other; read this before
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
  const name = elementNamer(root, 'smil');
  const entries: SmilEntry[] = [];
  for (const el of elements) {
    const target = smilTargetOf(el);
    if (!target || target === root) {
      warn(hrefOf(el)?.startsWith('#') === false ? `${nameOf(el)} names an element outside this document; it is not imported` : `${nameOf(el)} has no element to animate`);
      continue;
    }
    name(target);
    const all = times(el);
    if (!all) continue;
    const moving = tagOf(el) === 'animatemotion' ? 'motion' : tagOf(el) === 'animatetransform' ? 'transform' : el.getAttribute('attributeName');
    entries.push({ el, target, all, moves: `${idOf(target)}\u0000${moving}` });
  }
  entries.push(...inheritedEntries(entries));
  /** How many intervals animate each attribute, and when the last of them ends. */
  const intervals = new Map<string, { count: number; end: number }>();
  for (const { all, moves } of entries) {
    const seen = intervals.get(moves) ?? { count: 0, end: -Infinity };
    intervals.set(moves, { count: seen.count + all.length, end: Math.max(seen.end, ...all.map((at) => at.end)) });
  }
  const made: (Layer & { tracks: ClipTrack[]; shared: boolean; depth: number })[] = [];
  const taken = new Map<Element, Taken[]>();
  // One laid under an element that inherits it warned of what it could not carry on its own target already.
  const quiet: Warn = () => {};
  for (const { el, target, all, moves, depth = 0 } of entries) {
    const motion = tagOf(el) === 'animatemotion';
    const transform = tagOf(el) === 'animatetransform';
    const type = el.getAttribute('type') ?? 'translate';
    const { count, end } = intervals.get(moves)!;
    let took = false;
    all.forEach((at, i) => {
      const stack = taken.get(target) ?? [];
      const key = motion ? 'motion' : transformKeyOf(type, stack.filter((e) => e.type === type).length + 1);
      const one = trackOf(el, target, at, { shared: count > 1, hold: end, next: all[i + 1]?.begin ?? null }, key, depth > 0 ? quiet : warn);
      if (!one) return;
      took = true;
      made.push({ ...one, moves, at, shared: count > 1 && !transform, depth });
      if (transform) taken.set(target, [...stack, { type, sum: addsOf(el).sum, key, begin: at.begin }]);
    });
    if (took && targets) targets.set(target, (targets.get(target) ?? new Set<string>()).add(transform || motion ? 'transform' : el.getAttribute('attributeName') ?? ''));
  }
  if (made.length === 0) return undefined;
  stackByBegin(taken, stacks, made.flatMap(({ tracks }) => tracks));
  // SMIL lays a later begin over an earlier one, and a clip a track that comes onto its target later: those that
  // composite are put in order of begin, in the places they take, beneath them those an element inherits.
  const places = made.flatMap((m, i) => (m.shared ? [i] : []));
  const byBegin = places.map((i) => made[i]).sort((a, b) => b.depth - a.depth || a.at.begin - b.at.begin);
  places.forEach((i, k) => { made[i] = byBegin[k]; });
  revealBeneath(made);
  const [first] = made;
  const endless = ({ at }: (typeof made)[number]): boolean => !Number.isFinite(at.end) && Number.isFinite(at.pass);
  if (made.every((m) => endless(m) && m.tracks.length === 1 && m.at.begin === 0 && m.at.pass === first.at.pass)) {
    // Each is one looping nested timeline; the clip loops their one pass itself.
    return { version: 1, tracks: made.flatMap(({ tracks }) => (tracks[0] as ClipTimelineTrack).timeline.tracks), loop: true, duration: first.at.pass };
  }
  return { version: 1, tracks: made.flatMap(({ tracks }) => tracks), ...(made.some(endless) ? { duration: null } : {}) };
}
