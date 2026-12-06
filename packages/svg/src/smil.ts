/**
 * SMIL animation as a clip: each `<animate>`, `<set>` and `<animateTransform>` becomes a sampled
 * track named for what it moves, `<id>.<attribute>` or `<id>.transform.<type>`, with its repeats laid
 * out as keys. What it cannot carry is reported, never dropped silently.
 */
import { sampleTrack, type Clip, type ClipKey, type ClipSampledTrack, type ClipTimelineTrack, type SampledTrack } from '@weasel-js/animator';
import { clockValue, timeList, type TimeRef } from './smilTime';
import { addScaled, addValues, distance, lerpPathData, NEUTRAL, ownTransformValue, sameShape, smilKind, smilValue, transformValue, type SmilKind, type SmilValue } from './smilValues';
import { underlyingValueOf } from './underlyingValue';
import { tagOf } from './svgTag';
import { addsOf, hrefOf, smilTargetOf } from './smilElement';
import { getOwn } from '@weasel-js/registry';

const TAGS = ['animate', 'set', 'animatetransform', 'animatecolor', 'animatemotion'];

/** Where an animation is active on the document's clock, and how long one pass of it is. */
interface Interval { begin: number; end: number; pass: number }

type Warn = (message: string) => void;

/** Named once, for the track that moves it and every warning about it: its id, or with none, what it moves. */
function nameOf(el: Element): string {
  if (el.id) return `#${el.id}`;
  const what = tagOf(el) === 'animatetransform' ? `type="${el.getAttribute('type') ?? 'translate'}"` : `attributeName="${el.getAttribute('attributeName') ?? ''}"`;
  const on = hrefOf(el) ?? (el.parentElement?.id ? `#${el.parentElement.id}` : null);
  return tagOf(el) === 'animatemotion' ? `<animateMotion>${on ? ` on ${on}` : ''}` : `<${el.tagName} ${what}>${on ? ` on ${on}` : ''}`;
}

/** The interval of each animation element, resolved through the others' begins and ends. */
function createTimes(doc: Document, warn: Warn): (el: Element) => Interval | null {
  const known = new Map<Element, Interval | null>();
  const resolving = new Set<Element>();

  /** Where `ref` falls on the document's clock, for `of`'s begin or end (`which`); null, warned, where nothing tells. */
  const resolve = (ref: TimeRef, of: Element, which: 'begins' | 'ends'): number | null => {
    if (ref.kind === 'offset') return ref.ms;
    if (ref.kind === 'other') {
      warn(`${nameOf(of)} ${which} on "${ref.raw}", which waits on an event, a key, a wall clock or a script; a clip has no such clock, so it never ${which === 'begins' ? 'begins' : 'ends'} there`);
      return null;
    }
    const other = doc.getElementById(ref.id);
    if (!other || !TAGS.includes(tagOf(other))) {
      warn(`${nameOf(of)} times itself by #${ref.id}, which is no animation`);
      return null;
    }
    const at = intervalOf(other);
    if (!at) {
      warn(`${nameOf(of)} ${which} by #${ref.id}, which has no time the import knows`);
      return null;
    }
    if (ref.kind === 'sync') return (ref.edge === 'begin' ? at.begin : at.end) + ref.ms;
    const repeat = at.begin + ref.n * at.pass;
    if (repeat < at.end) return repeat + ref.ms;
    warn(`${nameOf(of)} ${which} at #${ref.id}'s repeat ${ref.n}, which it never reaches`);
    return null;
  };

  /** The earliest of `raw`'s times at or after `floor`, or `fallback` where there is no `raw`; null where none resolves.
   *  Where some resolve but every one falls before `floor`, `floor` itself. */
  const earliest = (raw: string | null, of: Element, which: 'begins' | 'ends', fallback: number | null, floor = -Infinity): number | null => {
    if (raw === null) return fallback;
    const resolved = timeList(raw).map((r) => resolve(r, of, which)).filter((t): t is number => t !== null);
    const times = resolved.filter((t) => t >= floor);
    if (resolved.length > 0 && times.length === 0) return floor;
    if (times.length > 1) warn(`${nameOf(of)} lists several times; it is imported at the earliest, once`);
    if (times.length === 0 && which === 'begins') warn(`${nameOf(of)} has no begin the import can place; it is not imported`);
    return times.length ? Math.min(...times) : null;
  };

  function intervalOf(el: Element): Interval | null {
    if (known.has(el)) return known.get(el)!;
    if (resolving.has(el)) {
      warn(`${nameOf(el)} is timed by a chain that comes back to it`);
      return null;
    }
    resolving.add(el);
    const begin = earliest(el.getAttribute('begin'), el, 'begins', 0);
    const durRaw = el.getAttribute('dur');
    const dur = durRaw === null || durRaw.trim() === 'indefinite' ? Infinity : clockValue(durRaw);
    let out: Interval | null = null;
    if (begin === null) out = null;
    else if (dur === null || dur <= 0) warn(`${nameOf(el)} has a dur of "${durRaw}", which plays nothing`);
    else {
      const repeat = el.getAttribute('repeatCount')?.trim();
      const repeatDur = el.getAttribute('repeatDur')?.trim();
      const byCount = repeat === undefined ? undefined : repeat === 'indefinite' ? Infinity : Number(repeat) * dur;
      const byDur = repeatDur === undefined ? undefined : repeatDur === 'indefinite' ? Infinity : clockValue(repeatDur) ?? undefined;
      let active = byCount === undefined && byDur === undefined ? dur : Math.min(byCount ?? Infinity, byDur ?? Infinity);
      const end = earliest(el.getAttribute('end'), el, 'ends', null, begin);
      if (end !== null) active = Math.min(active, end - begin);
      if (end === begin) warn(`${nameOf(el)} ends where it begins; it plays nothing`);
      out = Number.isNaN(active) || active <= 0 ? null : { begin, end: begin + active, pass: dur };
    }
    resolving.delete(el);
    known.set(el, out);
    return out;
  }
  return intervalOf;
}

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
      let run = 0;
      times = [0, ...gaps.map((g) => (run += g!) / total)];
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

/** The keys of every pass from `begin` to `end`, the last cut where the active duration ends, each
 *  pass's values moved by `step` times the passes before it, as `accumulate="sum"` adds them. A cut pass of values
 *  that `lerps` ends on its value there, through `interpolate` where given. */
function laidOut(pass: ClipKey[], at: Interval, lerps: boolean, el: Element, warn: Warn, step?: (value: SmilValue, passes: number) => SmilValue, interpolate?: (a: string, b: string, u: number) => string): ClipKey[] {
  const span = Number.isFinite(at.end) ? at.end - at.begin : at.pass;
  const out: ClipKey[] = [];
  for (let start = 0, n = 0; start < span; start += at.pass, n += 1) {
    const cut = span - start;
    const moved = (v: SmilValue): SmilValue => (step && n > 0 ? step(v, n) : v);
    for (const k of pass) if (k.t <= cut) out.push({ ...k, t: at.begin + start + k.t, value: moved(k.value as SmilValue) });
    if (cut < at.pass) {
      const track: SampledTrack<unknown> = { kind: 'sampled', keys: pass.map((k) => ({ ...k })) as never, ...(interpolate ? { interpolate: interpolate as never } : {}) };
      if (!lerps) warn(`${nameOf(el)} ends partway through a pass of values that step; it holds the last one reached`);
      out.push({ t: at.begin + span, value: moved((lerps ? sampleTrack(track, cut) : [...pass].reverse().find((k) => k.t <= cut)!.value) as SmilValue) });
    }
  }
  return out;
}

/** What an animation of `el`'s target reads the target's computed value as, for `to`, `by` and `fill="remove"`. */
function baseOf(target: Element, attribute: string, read: (raw: string) => SmilValue | null): SmilValue | null {
  const own = underlyingValueOf(target, attribute);
  return own === null ? null : read(own);
}

/**
 * The track one animation element makes, or null, warned, where it makes none. `under` says
 * whether another animation of the same attribute of the target comes before it.
 */
function trackOf(el: Element, target: Element, at: Interval, under: boolean, warn: Warn): ClipSampledTrack | null {
  const transform = tagOf(el) === 'animatetransform';
  const attribute = el.getAttribute('attributeName') ?? '';
  const type = el.getAttribute('type') ?? 'translate';
  const kind: SmilKind = transform ? 'list' : smilKind(attribute);
  const read = (raw: string): SmilValue | null => (transform ? transformValue(type, raw) : smilValue(kind, raw));
  if (!transform && attribute === '') {
    warn(`${nameOf(el)} names no attributeName`);
    return null;
  }
  const adds = addsOf(el);
  // A transform's by animation adds onto the element's own, so it starts from the type's neutral values.
  const base = !transform ? baseOf(target, attribute, read) : adds.byOnly ? [...getOwn(NEUTRAL, type) ?? []] : ownTransformValue(type, underlyingValueOf(target, 'transform'));
  let values = passValues(el, read, base, warn);
  if (!values) return null;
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
  const pass = passKeys(el, values, at.pass, steps, warn);
  if (!pass) return null;
  const step = stride === null || !Number.isFinite(at.end) ? undefined : (v: SmilValue, n: number) => addScaled(kind, v, stride, n) ?? v;
  const keys = laidOut(pass, at, !steps, el, warn, step, kind === 'path' ? lerpPathData : undefined);
  if (el.getAttribute('fill') !== 'freeze' && Number.isFinite(at.end)) {
    // A transform lets go to the element's own: an added one adds nothing, and an empty list unsets a replacing one.
    const rest = !transform ? base : sums ? [...getOwn(NEUTRAL, type)!] : [];
    if (rest === null) warn(`${nameOf(el)} lets go at its end, and its target has no ${attribute} of its own to go back to; it holds its last value`);
    else keys.push({ t: at.end, value: rest, easing: STEP });
  }
  const track: ClipSampledTrack = { kind: 'sampled', label: nameOf(el), target: `${target.id}.${transform ? `transform.${type}` : attribute}`, keys };
  if (kind === 'path' && !steps) track.interpolate = 'svg-path';
  return track;
}

/** An animation that repeats forever on `at.pass` as a nested timeline track looping one pass, from `at.begin`. */
function looped(track: ClipSampledTrack, at: Interval): ClipTimelineTrack {
  const nested: ClipTimelineTrack = { kind: 'timeline', label: track.label, at: at.begin, loop: true, timeline: { tracks: [track], duration: at.pass } };
  // Its clock stands at its first frame before it begins, where SMIL shows the element's own value.
  if (at.begin > 0) nested.window = [at.begin, null];
  return nested;
}

/**
 * The document's SMIL as a clip, or undefined where it has none. An animated element without an
 * `id` is given one, `smil-1` and on, so its node and its tracks name each other; read this before
 * the nodes are. Each element a track moves is entered in `targets` with what it moves: an attribute, or `transform`.
 * Where every animation repeats forever from 0 on one period, the clip loops on it; otherwise each
 * that repeats forever is a nested timeline looping its own pass, and the clip plays for good.
 */
export function readSmil(root: Element, warn: Warn, targets?: Map<Element, Set<string>>): Clip | undefined {
  const doc = root.ownerDocument;
  const elements = Array.from(root.getElementsByTagName('*')).filter((el) => TAGS.includes(tagOf(el)));
  if (elements.length === 0) return undefined;
  const times = createTimes(doc, warn);
  let minted = 0;
  const made: { track: ClipSampledTrack; at: Interval }[] = [];
  const animated = new Set<string>();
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
    const forever = !Number.isFinite(at.end);
    const moves = `${target.id}\u0000${tagOf(el) === 'animatetransform' ? 'transform' : el.getAttribute('attributeName')}`;
    const track = trackOf(el, target, forever ? { begin: 0, end: Infinity, pass: at.pass } : at, animated.has(moves), warn);
    animated.add(moves);
    if (!track) continue;
    made.push({ track, at });
    if (targets) targets.set(target, (targets.get(target) ?? new Set<string>()).add(tagOf(el) === 'animatetransform' ? 'transform' : el.getAttribute('attributeName') ?? ''));
  }
  if (made.length === 0) return undefined;
  const [first] = made;
  if (made.every(({ at }) => !Number.isFinite(at.end) && at.begin === 0 && at.pass === first.at.pass)) {
    return { version: 1, tracks: made.map(({ track }) => track), loop: true, duration: first.at.pass };
  }
  const tracks = made.map(({ track, at }) => (Number.isFinite(at.end) ? track : looped(track, at)));
  return { version: 1, tracks, ...(tracks.some((t) => t.kind === 'timeline') ? { duration: null } : {}) };
}
