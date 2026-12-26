/**
 * CSS animations as clip tracks: each `@keyframes` property an element's `animation` moves becomes
 * a sampled track named as SMIL's are, `<id>.<property>`, or `<id>.transform.css:…` for its whole
 * transform, with its iterations, direction, delay and fill laid out as keys. What it cannot carry
 * is reported.
 */
import type { ClipTrack } from '@weasel-js/animator';
import { declaredOf, isImportant, keyframesOf } from '../cascade/cascade';
import { cssTransformOf, givenListOf, givenTransform, isCssGeometry, type GivenTransform } from './cssGeometry';
import { pathDataOfCss } from './cssPathValue';
import { keywordValueOf, underlyingValueOf } from '../cascade/underlyingValue';
import { instanceParentOf } from '../cascade/useInstances';
import type { CssAnimation } from './cssTiming';
import { CSS_WIDE_KEYWORDS, PROPERTIES } from '../properties/properties';
import { animationsOf } from './cssAnimationList';
import { elementNamer } from '../read/elementId';
import { undisplayedAmong } from './cssDisplayed';
import { stopsOf } from './cssKeyframes';
import type { TransformStack } from '../smil/smilShapes';
import type { Stop } from './cssKeys';
import { propertyTracks, showingOf, type CssLoop, type Layer, type Moved, type PropertyTracks } from './cssStack';
import { accumulated, added, type TransformFn } from './cssTransformList';
import { aboutOrigin, cssTransformRest, transformValuesOf } from './cssTransformTrack';
import { transformOriginOf } from './cssTransformBox';
import { dashesAlike, sameShape, smilKind, STACKS, type SmilValue } from '../smil/smilValues';
import { lerpPathData } from '../smil/smilPathData';
import { attributeReader } from '../smil/attributeValue';
import { switchesOf } from '../smil/dashSwitch';

type Warn = (message: string) => void;

/** `stops` with `under` at 0 and 1 where the rule gives no value there, as CSS starts or ends at the element's own. */
function withEnds(stops: Stop[], under: string | null): Stop[] {
  const out = [...stops];
  if (under === null) return out;
  if (out[0].offset > 0) out.unshift({ offset: 0, raw: under, easing: null, under: true });
  if (out[out.length - 1].offset < 1) out.push({ offset: 1, raw: under, easing: null, under: true });
  return out;
}

const isKeyword = (raw: string): boolean => CSS_WIDE_KEYWORDS.has(raw.trim().toLowerCase());

/** `raw` as `prop` shows it on `el`, a CSS-wide keyword followed, in one case to compare by. */
const shownAs = (el: Element, prop: string, raw: string): string =>
  ((isKeyword(raw) ? keywordValueOf(el, prop, raw) : raw) ?? '').trim().toLowerCase();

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
  const value = (raw: string): SmilValue | null => {
    if (!isKeyword(raw)) return prop === 'd' ? pathDataOfCss(raw) : own(raw);
    const resolved = keywordValueOf(el, prop, raw);
    return resolved === null ? null : own(resolved);
  };
  const computed = underlyingValueOf(el, prop);
  const under = computed !== null ? own(computed) : null;
  const stops = withEnds(given, under === null ? null : computed);
  const read = stops.map((s) => (s.under ? under : value(s.raw)));
  // What a shorthand sets beside the property it is there to move.
  if (kind === 'string' && stops.every((s) => s.under || shownAs(el, prop, s.raw) === shownAs(el, prop, computed ?? ''))) return null;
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
  const halfway = switchesOf(kind, values);
  const switches = (i: number): Stop['switches'] =>
    (halfway.has(i) ? 'halfway' : kind === 'display' && i + 1 < values.length && values[i] !== values[i + 1] ? 'shown' : undefined);
  return {
    target: `${id}.${prop}`, values: dashes.values, stops: stops.map((s, i) => ({ ...s, switches: switches(i) })), rest: dashes.rest,
    lerps: sameShape(dashes.values), ...(kind === 'path' ? { interpolate: lerpPathData } : {}),
  };
}

/** `transform`: every keyframe's list about the element's origin, as one target's numbers. */
function transformMoved(el: Element, id: string, a: CssAnimation, given: Stop[], warn: Warn): Moved | null {
  const { origin, box, error } = transformOriginOf(el);
  if (error) warn(`#${id} has ${error}; it turns about 0 0`);
  const listOf = (given: GivenTransform | null) => (given === null ? [] : givenListOf(el, given, box));
  const under = listOf(givenTransform(el));
  if (under === null) warn(`#${id}'s own transform is not one the import reads; "${a.name}" moves it from none`);
  const own = under ?? [];
  const valueOf = (raw: string) => {
    if (!isKeyword(raw)) return cssTransformOf(el, raw, box);
    const word = raw.trim().toLowerCase();
    const parent = word === 'inherit' ? instanceParentOf(el) : null;
    return word === 'revert-layer' ? own : parent ? listOf(givenTransform(el, parent)) : [];
  };
  const stops = withEnds(given, '');
  let lists = stops.map((s) => (s.under ? own : valueOf(s.raw)));
  if (lists.some((l) => l === null)) {
    warn(`#${id}'s "${a.name}" moves a transform with a function the import does not read; it is not imported`);
    return null;
  }
  if (a.composition !== 'replace') {
    const composed = lists.map((l, i) => (stops[i].under ? l : a.composition === 'add' ? added(own, l!) : accumulated(own, l!)));
    if (composed.some((l) => l === null)) warn(`#${id}'s "${a.name}" accumulates a transform through a matrix with no inverse; it is imported as add`);
    lists = composed.map((l, i) => l ?? added(own, lists[i]!));
  }
  const moved = transformValuesOf(stops.map((s, i) => ({ offset: s.offset, easing: s.easing, fns: lists[i] as TransformFn[] })), origin);
  return {
    type: moved.type,
    target: `${id}.transform.${moved.type}`,
    values: moved.stops.map((s) => s.value),
    stops: moved.stops.map((s) => ({ offset: s.offset, raw: '', easing: s.easing, ...(s.switches ? { switches: s.switches } : {}) })),
    rest: cssTransformRest(moved.type, aboutOrigin(own, origin)),
    lerps: true, joins: a.composition !== 'replace' || stops.some((s) => s.under),
  };
}

/** The body of the `@keyframes` `a` runs on `#id`, or undefined, with a warning, for none. */
function bodyOf(el: Element, id: string, a: CssAnimation, warn: Warn): string | undefined {
  const body = keyframesOf(el.ownerDocument, a.name);
  if (body === undefined) warn(`#${id} runs the animation "${a.name}", which no @keyframes defines`);
  return body;
}

/**
 * Whether CSS lets a keyframe move `prop` on `el`: not where an `!important` declaration sets it, nor where it is an
 * attribute SMIL alone animates there, such as a line's `x2`. A name the import does not know may be CSS's.
 */
const isAnimatable = (el: Element, prop: string): boolean =>
  !isImportant(el, prop) && (Object.hasOwn(PROPERTIES, prop) || isCssGeometry(el, prop) || smilKind(prop) === 'string');

/** The properties `a`, whose `@keyframes` body is `body`, moves on `el`, whose id is `id`; `under` names those an animation before it in the list moves. */
function movedBy(el: Element, id: string, a: CssAnimation, body: string, under: ReadonlySet<string>, warn: Warn): Map<string, Moved> {
  const out = new Map<string, Moved>();
  for (const [prop, given] of stopsOf(body, warn)) {
    if (!isAnimatable(el, prop)) continue;
    const m = prop === 'transform' ? transformMoved(el, id, a, given, warn) : valuesMoved(el, id, a, prop, given, under.has(prop), warn);
    if (m) out.set(prop, m);
  }
  return out;
}

/** Whether a CSS animation of `el` moves its `display`. */
const movesDisplay = (el: Element): boolean => isAnimatable(el, 'display')
  && animationsOf(el).some((a) => showingOf(a) !== null && stopsOf(keyframesOf(el.ownerDocument, a.name) ?? '', () => {}).has('display'));

/**
 * The CSS animations of every displayed element under `root`, as tracks, with the loop of each track that runs
 * forever by itself, and whether any among the others goes on for good. An animated element without an `id` is given
 * a name, `css-1` and on; each is entered in `targets` with what it moves. Of several animations showing on one property,
 * the last in the list stands, or adds onto the others where it composites. `smil` has the elements SMIL moves the transform
 * of, which an animation here covers while it shows; each it moves the transform of is entered in `cssMoved`.
 */
export function readCssAnimations(
  root: Element, warn: Warn, targets?: Map<Element, Set<string>>, smil?: ReadonlyMap<Element, TransformStack>, cssMoved?: Set<Element>,
): PropertyTracks {
  const out: ClipTrack[] = [];
  const loops = new Map<ClipTrack, CssLoop>();
  let endless = false;
  const name = elementNamer(root, 'css');
  const elements = [root, ...Array.from(root.getElementsByTagName('*'))];
  const undrawn = undisplayedAmong(root, elements, (el) => targets?.get(el)?.has('display') === true || movesDisplay(el));
  for (const el of elements) {
    if (declaredOf(el, 'animation-name') === null || undrawn.has(el)) continue;
    const animations = animationsOf(el);
    if (animations.length === 0) continue;
    const id = name(el);
    const byProperty = new Map<string, Layer[]>();
    for (const a of animations) {
      const showing = showingOf(a);
      const body = bodyOf(el, id, a, warn);
      if (body === undefined || !showing) continue;
      for (const [prop, moved] of movedBy(el, id, a, body, new Set(byProperty.keys()), warn)) {
        const beneath = byProperty.get(prop);
        if (beneath && !moved.adds && a.composition !== 'replace') {
          warn(`#${id}'s "${a.name}" composites ${prop} by ${a.composition} onto "${beneath.at(-1)!.a.name}", which a clip cannot stack; it replaces it`);
        }
        byProperty.set(prop, [...(beneath ?? []), { a, moved, ...showing }]);
      }
    }
    for (const [prop, layers] of byProperty) {
      const overSmil = prop === 'transform' && smil?.has(el) === true;
      // SMIL moves the attribute, which the element's own CSS transform covers; with none, the empty list lets SMIL's show.
      const covers = overSmil && declaredOf(el, 'transform') !== null;
      if (prop === 'transform') cssMoved?.add(el);
      if (overSmil && !covers && layers.some((l) => l.moved.joins)) warn(`#${id}'s CSS animation takes up the transform SMIL moves, which the import does not carry; it takes up the attribute's`);
      const made = propertyTracks(id, overSmil && !covers ? layers.map((l) => ({ ...l, moved: { ...l.moved, rest: [] } })) : layers, covers);
      out.push(...made.tracks);
      for (const [track, loop] of made.loops) loops.set(track, loop);
      endless ||= made.endless;
      if (targets) targets.set(el, (targets.get(el) ?? new Set<string>()).add(prop));
    }
  }
  return { tracks: out, loops, endless };
}
