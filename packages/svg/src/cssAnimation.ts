/**
 * CSS animations as clip tracks: each `@keyframes` property an element's `animation` moves becomes
 * a sampled track named as SMIL's are, `<id>.<property>` or `<id>.transform.<type>`, with its
 * iterations, direction, delay and fill laid out as keys. What it cannot carry is reported.
 */
import { sampleTrack, type ClipKey, type ClipSampledTrack, type SampledTrack } from '@weasel-js/animator';
import { parseDeclarations } from './cssScan';
import { declaredOf, keyframesOf } from './cascade';
import { underlyingValueOf } from './underlyingValue';
import { animationsOf, cssEasing, reversedEasing, type CssAnimation, type CssEasing } from './cssTiming';
import { smilKind, smilValue, type SmilValue } from './smilValues';

type Warn = (message: string) => void;

/** Where a looping track starts and how long one period of it is. */
export interface CssLoop { begin: number; period: number }

/** One property's stops in a `@keyframes`: offset 0..1, value as written, and the easing out of it. */
interface Stop { offset: number; raw: string; easing: CssEasing | undefined | null }

const STEP: ClipKey['easing'] = { steps: 1 };
const TRANSFORMS: Readonly<Record<string, string>> = {
  translate: 'translate', translatex: 'translate', translatey: 'translate', scale: 'scale', rotate: 'rotate', skewx: 'skewX', skewy: 'skewY',
};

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

const angle = (raw: string): number | null => {
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+))(deg|rad|turn|grad)?$/i.exec(raw.trim());
  if (!m) return null;
  const k = { deg: 1, rad: 180 / Math.PI, turn: 360, grad: 0.9 }[(m[2] ?? 'deg').toLowerCase() as 'deg'];
  return Number(m[1]) * k;
};
const length = (raw: string): number | null => {
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+))(px)?$/i.exec(raw.trim());
  return m ? Number(m[1]) : null;
};

/** A CSS `transform` of one function as a SMIL type and its numbers, or null. */
function transformOf(raw: string, origin: [number, number]): { type: string; value: number[] } | null {
  const m = /^\s*([\w-]+)\(([^)]*)\)\s*$/.exec(raw);
  if (!m) return raw.trim() === 'none' ? { type: '', value: [] } : null;
  const fn = m[1].toLowerCase();
  const args = m[2].split(/[\s,]+/).filter(Boolean);
  const nums = (read: (s: string) => number | null): number[] | null => {
    const v = args.map(read);
    return v.every((n) => n !== null) ? (v as number[]) : null;
  };
  switch (fn) {
    case 'translate': { const v = nums(length); return v && { type: 'translate', value: [v[0], v[1] ?? 0] }; }
    case 'translatex': { const v = nums(length); return v && { type: 'translate', value: [v[0], 0] }; }
    case 'translatey': { const v = nums(length); return v && { type: 'translate', value: [0, v[0]] }; }
    case 'scale': { const v = nums((s) => (/^[+-]?[\d.]+$/.test(s) ? Number(s) : null)); return v && { type: 'scale', value: [v[0], v[1] ?? v[0]] }; }
    case 'rotate': { const v = nums(angle); return v && { type: 'rotate', value: [v[0], ...origin] }; }
    case 'skewx': case 'skewy': { const v = nums(angle); return v && { type: TRANSFORMS[fn], value: [v[0]] }; }
    default: return null;
  }
}

/** One pass's keys, 0 to `duration`, forward or backward, eased by each stop or else by `a`. */
function passKeys(values: SmilValue[], stops: Stop[], a: CssAnimation, backward: boolean): ClipKey[] {
  const keys = stops.map((s, i): ClipKey => {
    const key: ClipKey = { t: s.offset * a.duration, value: values[i] };
    const into = i > 0 ? (stops[i - 1].easing === null ? a.easing : stops[i - 1].easing) : undefined;
    if (into) key.easing = into;
    return key;
  });
  if (!backward) return keys;
  return keys.map((_k, i, all): ClipKey => {
    const from = all[all.length - 1 - i];
    const next = all[all.length - i];
    const key: ClipKey = { t: a.duration - from.t, value: from.value };
    const e = next ? reversedEasing(next.easing as CssEasing | undefined) : undefined;
    if (i > 0 && e) key.easing = e;
    return key;
  });
}

/** The value `keys` show at `t`: the last of several at `t`, or where they lead from `t` on. */
function valueAt(keys: ClipKey[], t: number, lerps: boolean): SmilValue {
  const held = [...keys].reverse().find((k) => k.t <= t) ?? keys[0];
  if (!lerps || held.t === t) return held.value as SmilValue;
  return sampleTrack({ kind: 'sampled', keys: keys.map((k) => ({ ...k })) } as SampledTrack<unknown>, t) as SmilValue;
}

/** `keys` cut to `from`..`to`: what they show at each end sampled there, those between kept. */
function windowed(keys: ClipKey[], from: number, to: number, lerps: boolean): ClipKey[] {
  const out: ClipKey[] = [{ t: from, value: valueAt(keys, from, lerps) }];
  for (const k of keys) {
    if (k.t <= from) continue;
    if (k.t >= to) {
      out.push(k.t === to ? k : { t: to, value: valueAt(keys, to, lerps), ...(k.easing ? { easing: k.easing } : {}) });
      break;
    }
    out.push(k);
  }
  return out;
}

/** Every pass of `a` laid out from its delay; the last cut where a fractional count ends. A run that starts
 *  before 0, by a negative delay, is cut at 0. `count` overrides how many passes a run forever lays out. */
function laidOut(values: SmilValue[], stops: Stop[], a: CssAnimation, lerps: boolean, count?: number): { keys: ClipKey[]; end: number } {
  const passes = Number.isFinite(a.iterations) ? a.iterations : count ?? (a.direction.startsWith('alternate') ? 2 : 1);
  const out: ClipKey[] = [];
  // A run of no passes still lays out the start of its first, where a fill holds it.
  for (let k = 0; k < Math.max(1, Math.ceil(passes)); k++) {
    const backward = a.direction === 'reverse' || (a.direction === 'alternate' && k % 2 === 1) || (a.direction === 'alternate-reverse' && k % 2 === 0);
    const pass = passKeys(values, stops, a, backward);
    const cut = Math.min(1, passes - k) * a.duration;
    const start = a.delay + k * a.duration;
    for (const key of pass) if (key.t <= cut) out.push({ ...key, t: start + key.t, ...(k > 0 && key.t === 0 ? { easing: STEP } : {}) });
    if (cut < a.duration && !pass.some((p) => p.t === cut)) out.push({ t: start + cut, value: valueAt(pass, cut, lerps) });
  }
  const end = Number.isFinite(a.iterations) ? a.delay + passes * a.duration : Infinity;
  return { keys: a.delay < 0 ? windowed(out, 0, Math.max(0, end), lerps) : out, end: Math.max(0, end) };
}

/** `a` with a negative delay folded into its first period, for a run forever. */
function foldedDelay(a: CssAnimation, period: number): CssAnimation {
  return a.delay < 0 && !Number.isFinite(a.iterations) ? { ...a, delay: -(-a.delay % period) } : a;
}

/** The tracks `a` makes on `el`, whose id is `id`. */
function tracksOf(el: Element, id: string, a: CssAnimation, warn: Warn): { tracks: ClipSampledTrack[]; loop?: CssLoop } {
  const body = keyframesOf(el.ownerDocument, a.name);
  if (body === undefined) {
    warn(`#${id} runs the animation "${a.name}", which no @keyframes defines`);
    return { tracks: [] };
  }
  if (!(a.duration > 0)) return { tracks: [] };
  const origin = (declaredOf(el, 'transform-origin') ?? '0 0').trim().split(/\s+/).map(length);
  if (origin.some((o) => o === null)) warn(`#${id} has a transform-origin in units the import cannot place; it turns about 0 0`);
  const at: [number, number] = origin.some((o) => o === null) ? [0, 0] : [origin[0]!, origin[1] ?? origin[0]!];
  const tracks: ClipSampledTrack[] = [];
  for (const [prop, given] of stopsOf(body)) {
    const stops = [...given];
    const computed = prop === 'transform' ? 'none' : underlyingValueOf(el, prop);
    const base = computed !== null && (prop === 'transform' || smilValue(smilKind(prop), computed) !== null) ? computed : null;
    // A keyframes rule without a 0% or a 100% for a property starts or ends at the element's computed value.
    if (stops[0].offset > 0 && base !== null) stops.unshift({ offset: 0, raw: base, easing: null });
    if (stops[stops.length - 1].offset < 1 && base !== null) stops.push({ offset: 1, raw: base, easing: null });
    let target: string;
    let values: SmilValue[];
    let lerps = true;
    if (prop === 'transform') {
      const read = stops.map((s) => transformOf(s.raw, at));
      const type = read.find((r) => r?.type)?.type;
      if (!type || read.some((r) => r === null || (r.type !== '' && r.type !== type))) {
        warn(`#${id}'s "${a.name}" moves a transform that is not one function of one kind throughout; it is not imported`);
        continue;
      }
      if (type !== 'rotate' && (at[0] !== 0 || at[1] !== 0)) warn(`#${id}'s "${a.name}" scales or skews about a transform-origin; it is imported about 0 0`);
      const neutral = { translate: [0, 0], scale: [1, 1], rotate: [0, ...at], skewX: [0], skewY: [0] }[type as 'translate']!;
      values = read.map((r) => (r!.type === '' ? neutral : r!.value));
      target = `${id}.transform.${type}`;
    } else {
      const kind = smilKind(prop);
      const read = stops.map((s) => smilValue(kind, s.raw));
      if (kind === 'string' || read.some((v) => v === null)) {
        warn(`#${id}'s "${a.name}" moves ${prop}, which the import does not carry`);
        continue;
      }
      values = read as SmilValue[];
      lerps = kind !== 'path';
      target = `${id}.${prop}`;
    }
    const { keys, end } = Number.isFinite(a.iterations) ? laidOut(values, stops, a, lerps) : loopedKeys(values, stops, a, lerps);
    const first = keys[0];
    if (a.delay > 0) {
      // Before its delay an animation shows its first value only when it fills backwards; else the element's own.
      const holds = a.fill === 'backwards' || a.fill === 'both';
      const before = holds ? first.value : baseValue(prop, base, values);
      if (before !== null) {
        keys.unshift({ t: 0, value: before });
        if (!holds) first.easing = STEP;
      }
    }
    if (Number.isFinite(end) && (a.fill === 'none' || a.fill === 'backwards')) {
      const after = baseValue(prop, base, values);
      if (after !== null) keys.push({ t: end, value: after, easing: STEP });
    }
    tracks.push({ kind: 'sampled', label: `#${id} ${a.name}`, target, keys });
  }
  const period = periodOf(a);
  const loop = Number.isFinite(a.iterations) ? undefined : { begin: Math.max(0, a.delay), period };
  return { tracks, ...(loop ? { loop } : {}) };
}

const periodOf = (a: CssAnimation): number => (a.direction.startsWith('alternate') ? 2 * a.duration : a.duration);

/** The keys of a run forever: one period from its delay, or, where the delay is negative, the period from 0. */
function loopedKeys(values: SmilValue[], stops: Stop[], a: CssAnimation, lerps: boolean): { keys: ClipKey[]; end: number } {
  const period = periodOf(a);
  const folded = foldedDelay(a, period);
  if (folded.delay >= 0) return laidOut(values, stops, folded, lerps);
  const twice = laidOut(values, stops, folded, lerps, 2 * Math.round(period / a.duration));
  return { keys: windowed(twice.keys, 0, period, lerps), end: Infinity };
}

function baseValue(prop: string, base: string | null, values: SmilValue[]): SmilValue | null {
  if (prop === 'transform') return values.find((v) => Array.isArray(v)) ? neutralLike(values[0] as number[]) : null;
  return base === null ? null : smilValue(smilKind(prop), base);
}

const neutralLike = (v: number[]): number[] => (v.length === 2 ? [0, 0] : v.length === 3 ? [0, v[1], v[2]] : [0]);

/**
 * The CSS animations of every element under `root`, as tracks, with the loop of each track that runs
 * forever. An animated element without an `id` is given one, `css-1` and on; each is entered in
 * `targets` with what it moves. Of two animations on one property, the later in the list stands.
 */
export function readCssAnimations(root: Element, warn: Warn, targets?: Map<Element, Set<string>>): { tracks: ClipSampledTrack[]; loops: CssLoop[] } {
  const out: ClipSampledTrack[] = [];
  const loops: CssLoop[] = [];
  let minted = 0;
  for (const el of [root, ...Array.from(root.getElementsByTagName('*'))]) {
    if (declaredOf(el, 'animation') === null && declaredOf(el, 'animation-name') === null) continue;
    const animations = animationsOf(el);
    if (animations.length === 0) continue;
    if (!el.id) {
      do el.id = `css-${++minted}`; while (el.ownerDocument.querySelectorAll(`[id="${el.id}"]`).length > 1);
    }
    const byTarget = new Map<string, { t: ClipSampledTrack; loop?: CssLoop }>();
    for (const a of animations) {
      const { tracks, loop } = tracksOf(el, el.id, a, warn);
      for (const t of tracks) byTarget.set(t.target!, { t, loop });
    }
    for (const { t, loop } of byTarget.values()) {
      out.push(t);
      if (loop) loops.push(loop);
      const moved = t.target!.slice(el.id.length + 1).startsWith('transform.') ? 'transform' : t.target!.slice(el.id.length + 1);
      if (targets) targets.set(el, (targets.get(el) ?? new Set<string>()).add(moved));
    }
  }
  return { tracks: out, loops };
}
