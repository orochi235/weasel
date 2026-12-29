/**
 * A clip written as an SVG animated by CSS: one `@keyframes` per node and property, run from a
 * rule selecting the node by its id. The inverse of `readCssAnimations`, naming tracks as it does.
 */
import type { Clip } from '@weasel-js/animator';
import { lerp } from '@weasel-js/geom';
import { dimension } from '../properties/propertyLengths';
import type { SerializeOptions } from '../write/serializeOptions';
import type { SvgNode } from '../types';
import { cssTimingOf, exactPointsOf, numText } from './easing';
import { lerpFor } from './lerpFor';
import { frameAt, serializeAnimated, type ClipPlan, type Frame } from './plan';

interface Rule { statics: string[]; animations: string[]; compositions: string[]; ends: string[]; animated: Set<string>; adds: boolean }

/** What `serializeCssAnimatedSvg` adds to `serializeSvg`'s options. */
export interface CssAnimatedOptions extends SerializeOptions {
  /**
   * What a viewer who asks for reduced motion sees: `'animate'` plays the clip as for anyone;
   * `'end'` shows every animated property at its value at the clip's end, with no animation, by a
   * `@media (prefers-reduced-motion: reduce)` rule. Default `'animate'`.
   */
  reducedMotion?: 'animate' | 'end';
}

/** Properties CSS reads as lengths, which a bare number is not. */
const LENGTHS = new Set(['stroke-width', 'font-size', 'letter-spacing', 'word-spacing']);

/** `text` as `prop` takes it in CSS: a length in px, path data inside `path()` on one line, `none` bare. */
function cssValue(prop: string, text: string): string {
  if (LENGTHS.has(prop) && dimension(text.trim())?.unit === '') return `${text.trim()}px`;
  // A CSS string cannot hold the line breaks path data may.
  if (prop === 'd') return /^\s*none\s*$/i.test(text) ? 'none' : `path("${text.replace(/\s+/g, ' ')}")`;
  return text;
}

/** `s` as a CSS identifier, escaping what an identifier cannot hold as it stands. */
function cssIdent(s: string): string {
  const escape = (c: string): string => `\\${c.codePointAt(0)!.toString(16)} `;
  return s.replace(/[^\w-]/gu, escape).replace(/^(-?)(\d)/, (_m, dash: string, d: string) => dash + escape(d)).replace(/^-$/, escape);
}

/** `frames` with each span eased by a curve made of bezier segments split into those segments, as keys. */
function exactFramesOf(prop: string, frames: readonly Frame[]): Frame[] {
  const out = [frames[0]];
  for (let i = 1; i < frames.length; i++) {
    const [from, to] = [frames[i - 1], frames[i]];
    const pts = exactPointsOf(to.easing);
    const inner = pts && from.t < to.t && from.text !== to.text ? pts.slice(1, -1).map((p) => ({ p, value: lerpFor(prop, from.value, to.value, p.v) })) : [];
    if (!pts || inner.length === 0 || inner.some((x) => x.value === null)) {
      out.push(to);
      continue;
    }
    for (const { p, value } of inner) out.push({ ...frameAt(prop, lerp(from.t, to.t, p.t), value!), easing: { bezier: p.ease! } });
    out.push({ ...to, easing: { bezier: pts[pts.length - 1].ease! } });
  }
  return out;
}

/** The keyframes of one track, each eased by the key after it. */
function framesOf(prop: string, given: readonly Frame[], duration: number): string {
  // Of several keys at the start, the last is what shows there, and what backwards fill and a seek to 0 show.
  const frames = exactFramesOf(prop, given).filter((f, i, all) => !(f.t <= 0 && (all[i + 1]?.t ?? Infinity) <= 0));
  const offsets = offsetsOf(frames.map((f) => (f.t / duration) * 100), duration);
  return frames.map((f, i) => {
    const next = frames[i + 1];
    const timing = next ? `; animation-timing-function: ${cssTimingOf(next.easing)}` : '';
    return `${offsets[i]}% { ${prop}: ${cssValue(prop, f.text)}${timing} }`;
  }).join(' ');
}

/** Percent offsets, keeping distinct key times and separating keys that share a time. */
function offsetsOf(given: readonly number[], duration: number): number[] {
  const digits = Math.min(100, Math.max(4, Math.ceil(Math.log10(duration / 100))));
  const precision = 10 ** -digits;
  const round = (v: number): number => Number(v.toFixed(digits));
  const out: number[] = [];
  for (let i = 0; i < given.length;) {
    const at = given[i];
    let end = i + 1;
    while (given[end] === at) end++;
    const previous = given[i - 1] ?? -Infinity;
    const next = given[end] ?? Infinity;
    const nearest = Math.min(at - previous, next - at);
    const rounded = round(at);
    const base = Math.abs(rounded - at) <= nearest / 1000 ? rounded : at;
    const count = end - i;
    const backward = at === 100;
    const room = backward ? at - previous : next - at;
    const step = Math.min(precision, room / count / 2);
    for (let n = 0; n < count; n++) {
      const distance = backward ? n - count + 1 : n;
      const offset = base + distance * step;
      out.push(step === precision && base === rounded ? round(offset) : offset);
    }
    i = end;
  }
  return out;
}

/**
 * The stylesheet playing `plan`, and showing its end instead where `reducedMotion` is `'end'`, on
 * nodes whose ids are written under `scope` (`idPrefix`), which its keyframe names begin with too.
 */
function styleOf({ duration, passes, tracks }: ClipPlan, reducedMotion: 'animate' | 'end', scope: string): string {
  const iterations = passes === Infinity ? 'infinite' : numText(passes);
  const rules = new Map<string, Rule>();
  const frames: string[] = [];
  const names = new Set<string>();
  for (const { id: own, prop, still, frames: moving, composite } of tracks) {
    const id = scope + own;
    const rule = rules.get(id) ?? rules.set(id, { statics: [], animations: [], compositions: [], ends: [], animated: new Set(), adds: false }).get(id)!;
    if (still !== undefined && !rule.animated.has(prop)) {
      rule.statics.push(`${prop}: ${cssValue(prop, still.text)}`);
      continue;
    }
    const keys = still ? [{ ...still, t: 0 }, { ...still, t: duration }] : moving;
    rule.animated.add(prop);
    let name = `${cssIdent(id)}-${prop}`;
    for (let n = 2; names.has(name); n++) name = `${cssIdent(id)}-${prop}-${n}`;
    names.add(name);
    frames.push(`@keyframes ${name} { ${framesOf(prop, keys, duration)} }`);
    rule.animations.push(`${name} ${numText(duration)}ms linear ${iterations} both`);
    rule.compositions.push(composite ?? 'replace');
    rule.adds ||= composite === 'add';
    rule.ends.push(`${prop}: ${cssValue(prop, keys[keys.length - 1].text)}`);
  }
  const selectors = [...rules].map(([id, { statics, animations, compositions, adds }]) => {
    const declarations = animations.length > 0 ? [...statics, `animation: ${animations.join(', ')}`] : statics;
    if (adds) declarations.push(`animation-composition: ${compositions.join(', ')}`);
    return `#${cssIdent(id)} { ${declarations.join('; ')} }`;
  });
  // Later than the rules it overrides, at the same specificity, so it wins by source order alone. A value that adds
  // is no value by itself, so a node with one is shown its end by its animations run to the end of one pass instead.
  const ends = [...rules].filter(([, rule]) => rule.ends.length > 0)
    .map(([id, rule]) => (rule.adds
      ? `#${cssIdent(id)} { animation-delay: -${numText(duration)}ms; animation-iteration-count: 1 }`
      : `#${cssIdent(id)} { animation: none; ${rule.ends.join('; ')} }`));
  const reduced = reducedMotion === 'end' && ends.length > 0 ? [`@media (prefers-reduced-motion: reduce) { ${ends.join(' ')} }`] : [];
  return [...frames, ...selectors, ...reduced].join('\n');
}

/**
 * `nodes` as an SVG document animated by `clip` in CSS keyframes. Each sampled track
 * `<id>.<property>` runs on the node with that id, for the clip's duration (else to its last key),
 * as often as its `loop` says, filling both ways. Trim tracks are drawn as a dash on
 * `pathLength="1"` (see `dashTracksOf`). A track this cannot write, or whose id no node has, is
 * skipped with a warning through `opts.onWarn`; `opts.decorate` is kept and added to.
 * `opts.reducedMotion` says what a viewer asking for reduced motion sees. `opts.idPrefix` scopes the
 * keyframe names and selectors with the ids, so two documents inlined in one page keep apart.
 */
export function serializeCssAnimatedSvg(nodes: SvgNode[], clip: Clip, opts: CssAnimatedOptions = {}): string {
  const { reducedMotion = 'animate', ...rest } = opts;
  return serializeAnimated(nodes, clip, rest, 'CSS', (plan) => {
    const style = styleOf(plan, reducedMotion, rest.idPrefix ?? '');
    return style ? { style } : {};
  });
}
