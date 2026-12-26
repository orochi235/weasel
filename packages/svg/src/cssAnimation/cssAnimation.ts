/**
 * CSS animations as clip tracks: each `@keyframes` property an element's `animation` moves becomes
 * a sampled track named as SMIL's are, `<id>.<property>`, or `<id>.transform.css:…` for its whole
 * transform, with its iterations, direction, delay and fill laid out as keys. What it cannot carry
 * is reported.
 */
import type { ClipTrack } from '@weasel-js/animator';
import { declaredOf, keyframesOf } from '../cascade/cascade';
import { pathDataOfCss } from '../properties/geometryProperties';
import { underlyingValueOf } from '../cascade/underlyingValue';
import type { CssAnimation } from './cssTiming';
import { animationsOf } from './cssAnimationList';
import { stopsOf } from './cssKeyframes';
import type { Stop } from './cssKeys';
import { propertyTracks, showingOf, type CssLoop, type Layer, type Moved, type PropertyTracks } from './cssStack';
import { accumulated, added, transformListOf, type TransformFn } from './cssTransformList';
import { aboutOrigin, cssTransformRest, transformValuesOf } from './cssTransformTrack';
import { CSS_WIDE_KEYWORDS } from '../properties/properties';
import { transformOriginOf } from './cssTransformBox';
import { dashesAlike, sameShape, smilKind, STACKS, type SmilValue } from '../smil/smilValues';
import { attributeReader } from '../smil/attributeValue';
import { dashSwitches } from '../smil/dashSwitch';

type Warn = (message: string) => void;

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
  const own = attributeReader(el, prop);
  const value = prop === 'd' ? pathDataOfCss : own;
  const computed = underlyingValueOf(el, prop);
  const under = computed !== null ? own(computed) : null;
  const stops = withEnds(given, under === null ? null : computed);
  const read = stops.map((s) => (s.under ? under : value(s.raw)));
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
  const reset = css !== null && CSS_WIDE_KEYWORDS.has(css.trim().toLowerCase());
  const under = reset ? [] : css !== null ? transformListOf(css, box) : transformListOf(el.getAttribute('transform') ?? '', box, true);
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
    type: moved.type,
    target: `${id}.transform.${moved.type}`,
    values: moved.stops.map((s) => s.value),
    stops: moved.stops.map((s) => ({ offset: s.offset, raw: '', easing: s.easing })),
    rest: cssTransformRest(moved.type, aboutOrigin(own, origin)),
    lerps: true,
  };
}

/** The body of the `@keyframes` `a` runs on `#id`, or undefined, with a warning, for none. */
function bodyOf(el: Element, id: string, a: CssAnimation, warn: Warn): string | undefined {
  const body = keyframesOf(el.ownerDocument, a.name);
  if (body === undefined) warn(`#${id} runs the animation "${a.name}", which no @keyframes defines`);
  return body;
}

/** The properties `a`, whose `@keyframes` body is `body`, moves on `el`, whose id is `id`; `under` names those an animation before it in the list moves. */
function movedBy(el: Element, id: string, a: CssAnimation, body: string, under: ReadonlySet<string>, warn: Warn): Map<string, Moved> {
  const out = new Map<string, Moved>();
  for (const [prop, given] of stopsOf(body, warn)) {
    const m = prop === 'transform' ? transformMoved(el, id, a, given, warn) : valuesMoved(el, id, a, prop, given, under.has(prop), warn);
    if (m) out.set(prop, m);
  }
  return out;
}

/**
 * The CSS animations of every element under `root`, as tracks, with the loop of each track that runs
 * forever by itself, and whether any among the others goes on for good. An animated element without an `id` is given
 * one, `css-1` and on; each is entered in `targets` with what it moves. Of several animations showing on one property,
 * the last in the list stands, or adds onto the others where it composites.
 */
export function readCssAnimations(root: Element, warn: Warn, targets?: Map<Element, Set<string>>): PropertyTracks {
  const out: ClipTrack[] = [];
  const loops = new Map<ClipTrack, CssLoop>();
  let endless = false;
  let minted = 0;
  for (const el of [root, ...Array.from(root.getElementsByTagName('*'))]) {
    if (declaredOf(el, 'animation-name') === null) continue;
    const animations = animationsOf(el);
    if (animations.length === 0) continue;
    if (!el.id) {
      do el.id = `css-${++minted}`; while (el.ownerDocument.querySelectorAll(`[id="${el.id}"]`).length > 1);
    }
    const byProperty = new Map<string, Layer[]>();
    for (const a of animations) {
      const showing = showingOf(a);
      const body = bodyOf(el, el.id, a, warn);
      if (body === undefined || !showing) continue;
      for (const [prop, moved] of movedBy(el, el.id, a, body, new Set(byProperty.keys()), warn)) {
        const beneath = byProperty.get(prop);
        if (beneath && !moved.adds && a.composition !== 'replace') {
          warn(`#${el.id}'s "${a.name}" composites ${prop} by ${a.composition} onto "${beneath.at(-1)!.a.name}", which a clip cannot stack; it replaces it`);
        }
        byProperty.set(prop, [...(beneath ?? []), { a, moved, ...showing }]);
      }
    }
    for (const [prop, layers] of byProperty) {
      const made = propertyTracks(el.id, layers);
      out.push(...made.tracks);
      for (const [track, loop] of made.loops) loops.set(track, loop);
      endless ||= made.endless;
      if (targets) targets.set(el, (targets.get(el) ?? new Set<string>()).add(prop));
    }
  }
  return { tracks: out, loops, endless };
}
