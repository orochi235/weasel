/**
 * CSS animations as clip tracks: each `@keyframes` property an element's `animation` moves becomes
 * a sampled track named as SMIL's are, `<id>.<property>`, or `<id>.transform.css:…` for its whole
 * transform, with its iterations, direction, delay and fill laid out as keys. What it cannot carry
 * is reported.
 */
import type { ClipKey, ClipSampledTrack, ClipTimelineTrack, ClipTrack } from '@weasel-js/animator';
import { parseDeclarations } from './cssScan';
import { declaredOf, keyframesOf } from './cascade';
import { underlyingValueOf } from './underlyingValue';
import { cssEasing, type CssAnimation } from './cssTiming';
import { animationsOf } from './cssAnimationList';
import { keysOf, periodKeys, periodOf, repeatsOf, type Stop } from './cssKeys';
import { accumulated, added, transformListOf, type TransformFn } from './cssTransformList';
import { aboutOrigin, cssTransformRest, transformValuesOf } from './cssTransformTrack';
import { transformOriginOf } from './cssTransformBox';
import { dashesAlike, sameShape, smilKind, STACKS, type SmilValue } from './smilValues';
import { attributeReader } from './attributeValue';
import { dashSwitches } from './dashSwitch';

type Warn = (message: string) => void;

/** Where a looping track starts, how long one period of it is, and whether it shows its first value before it starts,
 *  as one filling backwards does. */
export interface CssLoop { begin: number; period: number; backwards: boolean }

/** What a property's stops come to: the values at each, the stops themselves, and the value shown where the animation is not. */
interface Moved {
  target: string; values: SmilValue[]; stops: Stop[]; rest: SmilValue | null; lerps: boolean;
  /** Whether it adds onto another animation of its property. */
  adds?: boolean;
}

const STEP: ClipKey['easing'] = { steps: 1 };

/** A `@keyframes` body as stops per property. */
function stopsOf(body: string): Map<string, Stop[]> {
  const out = new Map<string, Stop[]>();
  for (const [, selectors, block] of body.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const declarations = parseDeclarations(block);
    const ease = declarations.find((d) => d.prop === 'animation-timing-function');
    const easing = ease ? cssEasing(ease.value) : null;
    for (const sel of selectors.split(',').map((s) => s.trim().toLowerCase())) {
      const offset = sel === 'from' ? 0 : sel === 'to' ? 1 : sel.endsWith('%') ? Number(sel.slice(0, -1)) / 100 : NaN;
      if (!(offset >= 0 && offset <= 1)) continue;
      for (const d of declarations) {
        if (d.prop === 'animation-timing-function') continue;
        const list = out.get(d.prop) ?? out.set(d.prop, []).get(d.prop)!;
        const same = list.findIndex((s) => s.offset === offset);
        if (same >= 0) list.splice(same, 1);
        list.push({ offset, raw: d.value, easing });
      }
    }
  }
  for (const list of out.values()) list.sort((a, b) => a.offset - b.offset);
  return out;
}

/** `stops` with `under` at 0 and 1 where the rule gives no value there, as CSS starts or ends at the element's own. */
function withEnds(stops: Stop[], under: string | null): Stop[] {
  const out = [...stops];
  if (under === null) return out;
  if (out[0].offset > 0) out.unshift({ offset: 0, raw: under, easing: null, under: true });
  if (out[out.length - 1].offset < 1) out.push({ offset: 1, raw: under, easing: null, under: true });
  return out;
}

/** `v` with every number 0. */
const zeroOf = (v: SmilValue): SmilValue => (typeof v === 'number' ? 0 : Array.isArray(v) ? v.map(() => 0) : v);

/**
 * A property other than `transform`: its values read as SMIL's are, added onto the element's own where `a`
 * composites. `over` says another animation in the list before it moves the property: one that composites then adds
 * onto what that shows, its values what it adds and a keyframe it gives no value at adding nothing.
 */
function valuesMoved(el: Element, id: string, a: CssAnimation, prop: string, given: Stop[], over: boolean, warn: Warn): Moved | null {
  const kind = smilKind(prop);
  const value = attributeReader(el, prop);
  const computed = underlyingValueOf(el, prop);
  const under = computed !== null ? value(computed) : null;
  const stops = withEnds(given, under === null ? null : computed);
  const read = stops.map((s) => value(s.raw));
  if (kind === 'string' || read.some((v) => v === null)) {
    warn(`#${id}'s "${a.name}" moves ${prop}, which the import does not carry`);
    return null;
  }
  let values = read as SmilValue[];
  if (over && a.composition !== 'replace' && STACKS.has(kind)) {
    values = values.map((v, i) => (stops[i].under ? zeroOf(v) : v));
    return { target: `${id}.${prop}`, values, stops, rest: zeroOf(values[0]), lerps: sameShape(values), adds: true };
  }
  if (over && a.composition !== 'replace') warn(`#${id}'s "${a.name}" composites ${prop} by ${a.composition} onto another animation of it, which the import sums for numbers alone; it replaces it`);
  if (a.composition !== 'replace') {
    const sum = (v: SmilValue): SmilValue | null => {
      if (typeof v === 'number' && typeof under === 'number') return v + under;
      if ((kind === 'pair' || kind === 'list' || kind === 'dashes') && Array.isArray(v) && Array.isArray(under) && v.length === under.length) return v.map((x, i) => x + under[i]);
      return null;
    };
    const summed = values.map((v, i) => (stops[i].under ? v : sum(v)));
    if (summed.some((v) => v === null)) warn(`#${id}'s "${a.name}" composites ${prop} by ${a.composition}, which the import carries for numbers alone; it replaces the element's own`);
    else values = summed as SmilValue[];
  }
  const dashes = kind === 'dashes' ? dashesAlike(values, under) : { values, rest: under };
  const lerps = kind !== 'path' && sameShape(dashes.values);
  const switches = dashSwitches(kind === 'dashes' ? values : []);
  return { target: `${id}.${prop}`, values: dashes.values, stops: stops.map((s, i) => (switches.has(i) ? { ...s, switches: true } : s)), rest: dashes.rest, lerps };
}

/** `transform`: every keyframe's list about the element's origin, as one target's numbers. */
function transformMoved(el: Element, id: string, a: CssAnimation, given: Stop[], warn: Warn): Moved | null {
  const placed = transformOriginOf(el);
  if ('error' in placed) warn(`#${id} has ${placed.error}; it turns about 0 0`);
  const origin: [number, number] = 'error' in placed ? [0, 0] : placed.origin;
  const box = 'error' in placed ? null : placed.box;
  const css = declaredOf(el, 'transform');
  const under = css !== null ? transformListOf(css, box) : transformListOf(el.getAttribute('transform') ?? '', box, true);
  if (under === null) warn(`#${id}'s own transform is not one the import reads; "${a.name}" moves it from none`);
  const own = under ?? [];
  const stops = withEnds(given, '');
  let lists = stops.map((s) => (s.under ? own : transformListOf(s.raw, box)));
  if (lists.some((l) => l === null)) {
    warn(`#${id}'s "${a.name}" moves a transform with a function the import does not read; it is not imported`);
    return null;
  }
  if (a.composition !== 'replace') {
    const composed = lists.map((l, i) => (stops[i].under ? l : a.composition === 'add' ? added(own, l!) : accumulated(own, l!)));
    if (composed.some((l) => l === null)) warn(`#${id}'s "${a.name}" accumulates a transform whose functions differ from its own; it is imported as add`);
    lists = composed.map((l, i) => l ?? added(own, lists[i]!));
  }
  const moved = transformValuesOf(stops.map((s, i) => ({ offset: s.offset, easing: s.easing, fns: lists[i] as TransformFn[] })), origin);
  if (!moved) {
    warn(`#${id}'s "${a.name}" moves its transform through a matrix with no inverse; it is not imported`);
    return null;
  }
  return {
    target: `${id}.transform.${moved.type}`,
    values: moved.stops.map((s) => s.value),
    stops: moved.stops.map((s) => ({ offset: s.offset, raw: '', easing: s.easing })),
    rest: cssTransformRest(moved.type, aboutOrigin(own, origin)),
    lerps: true,
  };
}

/** Whether `a` shows its first value through its delay. */
const fillsBackwards = (a: CssAnimation): boolean => a.fill === 'backwards' || a.fill === 'both';

/**
 * The track `moved` makes under `a`, and where its passes end: its passes, then what shows before its delay and after
 * its end. A run forever is one period from 0, or from where a negative delay starts it, which `readAnimations` loops;
 * a finite run of many periods loops them in `loop`, a nested timeline, before its track lays out the last.
 */
function trackOf(a: CssAnimation, id: string, moved: Moved): { track: ClipSampledTrack; loop?: ClipTimelineTrack; end: number } {
  const sampled = (keys: ClipKey[]): ClipSampledTrack => ({
    kind: 'sampled', label: `#${id} ${a.name}`, target: moved.target, keys, ...(moved.adds ? { composite: 'add' as const } : {}),
  });
  if (!Number.isFinite(a.iterations)) {
    return { track: sampled(keysOf(moved.values, moved.stops, { ...a, delay: Math.min(0, a.delay) }, moved.lerps).keys), end: Infinity };
  }
  const repeats = repeatsOf(a);
  const { keys, end } = keysOf(moved.values, moved.stops, repeats?.tail ?? a, moved.lerps);
  const first = keys[0];
  // Through its delay the loop shows its first frame, or lets go where the animation does not fill backwards.
  const loop: ClipTimelineTrack | undefined = repeats && {
    kind: 'timeline', label: `#${id} ${a.name}`, at: repeats.at, loop: repeats.loops,
    window: [a.delay > 0 && !fillsBackwards(a) ? a.delay : 0, repeats.tail.delay],
    timeline: { tracks: [sampled(periodKeys(moved.values, moved.stops, a, moved.lerps))], duration: periodOf(a) },
  };
  if (a.delay > 0 && !loop) {
    // Before its delay an animation shows its first value only when it fills backwards; else the element's own.
    const holds = fillsBackwards(a);
    const before = holds ? first.value : moved.rest;
    if (before !== null) {
      keys.unshift({ t: 0, value: before });
      if (!holds) first.easing = STEP;
    }
  }
  if (Number.isFinite(end) && (a.fill === 'none' || a.fill === 'backwards') && moved.rest !== null) {
    keys.push({ t: end, value: moved.rest, easing: STEP });
  }
  return { track: sampled(keys), ...(loop ? { loop } : {}), end };
}

/** One animation's track on one property, the nested timeline looping its repeats before it, where its passes end,
 *  and whether it holds its last value past there; `forever`, where it runs forever, its loop. */
interface Made { track: ClipSampledTrack; repeats?: ClipTimelineTrack; end: number; holds: boolean; name: string; forever?: CssLoop }

/** The tracks `a` makes on `el`, whose id is `id`, by the property each moves; `moved` names the properties an
 *  animation before it in the list moves. */
function tracksOf(el: Element, id: string, a: CssAnimation, moved: ReadonlySet<string>, warn: Warn): { tracks: Map<string, Made> } {
  const tracks = new Map<string, Made>();
  const body = keyframesOf(el.ownerDocument, a.name);
  if (body === undefined) {
    warn(`#${id} runs the animation "${a.name}", which no @keyframes defines`);
    return { tracks };
  }
  if (!(a.duration > 0)) return { tracks };
  const forever = Number.isFinite(a.iterations) ? undefined : { begin: Math.max(0, a.delay), period: periodOf(a), backwards: fillsBackwards(a) };
  for (const [prop, given] of stopsOf(body)) {
    const m = prop === 'transform' ? transformMoved(el, id, a, given, warn) : valuesMoved(el, id, a, prop, given, moved.has(prop), warn);
    if (!m) continue;
    const { track, loop, end } = trackOf(a, id, m);
    tracks.set(prop, {
      track, ...(loop ? { repeats: loop } : {}), end, holds: a.fill === 'forwards' || a.fill === 'both', name: a.name, ...(forever ? { forever } : {}),
    });
  }
  return { tracks };
}

/**
 * The CSS animations of every element under `root`, as tracks, with the loop of each track that runs
 * forever. An animated element without an `id` is given one, `css-1` and on; each is entered in
 * `targets` with what it moves. Of two animations on one property, the later in the list stands, or adds onto the
 * earlier where it composites.
 */
export function readCssAnimations(root: Element, warn: Warn, targets?: Map<Element, Set<string>>): { tracks: ClipTrack[]; loops: Map<ClipTrack, CssLoop> } {
  const out: ClipTrack[] = [];
  const loops = new Map<ClipTrack, CssLoop>();
  let minted = 0;
  for (const el of [root, ...Array.from(root.getElementsByTagName('*'))]) {
    if (declaredOf(el, 'animation-name') === null) continue;
    const animations = animationsOf(el);
    if (animations.length === 0) continue;
    if (!el.id) {
      do el.id = `css-${++minted}`; while (el.ownerDocument.querySelectorAll(`[id="${el.id}"]`).length > 1);
    }
    // Each property's animations from the bottom up: one that replaces it drops those before it.
    const byProperty = new Map<string, Made[]>();
    for (const a of animations) {
      const { tracks } = tracksOf(el, el.id, a, new Set(byProperty.keys()), warn);
      for (const [prop, made] of tracks) {
        const beneath = byProperty.get(prop);
        if (beneath && made.track.composite !== 'add' && a.composition !== 'replace') {
          warn(`#${el.id}'s "${a.name}" composites ${prop} by ${a.composition} onto "${beneath.at(-1)!.name}", which a clip cannot stack; it replaces it`);
        }
        byProperty.set(prop, made.track.composite === 'add' && beneath ? [...beneath, made] : [made]);
      }
    }
    for (const [prop, stack] of byProperty) {
      const last = Math.max(...stack.map((m) => m.end));
      for (const { track, repeats, end, holds, forever } of stack) {
        // One filling forwards holds what it adds while another goes on under it, rather than giving it to the element.
        if (track.composite === 'add' && holds && end < last && Number.isFinite(last)) track.keys.push({ t: last, value: track.keys.at(-1)!.value, easing: STEP });
        if (repeats) out.push(repeats);
        out.push(track);
        if (forever) loops.set(track, forever);
      }
      if (targets) targets.set(el, (targets.get(el) ?? new Set<string>()).add(prop));
    }
  }
  return { tracks: out, loops };
}
