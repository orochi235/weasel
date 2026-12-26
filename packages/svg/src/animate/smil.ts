/**
 * A clip written as an SVG animated by SMIL: one `<animate>` per node and attribute, inside the
 * node's element. The inverse of the SMIL import, naming tracks as it does.
 */
import type { Clip } from '@weasel-js/animator';
import { escapeAttr } from '@weasel-js/registry';
import type { SerializeOptions } from '../write/serializeOptions';
import type { SvgNode } from '../types';
import { numText, smilTimingOf } from './easing';
import { lerpFor } from './lerpFor';
import { frameAt, serializeAnimated, type ClipPlan, type Frame, type PlannedTrack, type Warn } from './plan';

/** How the span into a frame moves: `hold` where nothing moves, so any calcMode carries it. */
type Mode = 'linear' | 'spline' | 'discrete' | 'hold';
interface Span { mode: Mode; keySpline?: string }
interface Point { frame: Frame; into: Span }

const LINEAR_SPLINE = '0 0 1 1';

/** How SMIL moves along a span eased by `ease`: a spline for a bezier, else linear. */
const spanOf = (ease: readonly number[] | undefined): Span => (ease ? { mode: 'spline', keySpline: ease.map(numText).join(' ') } : { mode: 'linear' });

/**
 * The points one span from `from` to `to` lowers to, `to` last: the inserted points of an easing
 * SMIL has no form for, each eased as its point says, held from 0 and to 1 where they start or end
 * inside.
 */
function spanPoints(prop: string, from: Frame, to: Frame, lossy: () => void): Point[] {
  if (from.text === to.text || from.t === to.t) return [{ frame: to, into: { mode: 'hold' } }];
  const timing = smilTimingOf(to.easing);
  if (!timing.expand) return [{ frame: to, into: { mode: timing.calcMode, keySpline: timing.keySpline } }];
  const span = to.t - from.t;
  const inserted: Point[] = [];
  const pts = timing.expand;
  const last = pts[pts.length - 1];
  const ends = last.t === 1 && last.v === 1;
  const held = [...(pts[0].t > 0 ? [{ t: 0, v: pts[0].v }] : []), ...(ends ? pts.slice(0, -1) : pts), ...(last.t < 1 ? [{ t: 1, v: last.v }] : [])];
  for (const p of held) {
    const value = lerpFor(prop, from.value, to.value, p.v);
    if (value === null) {
      lossy();
      return [{ frame: to, into: { mode: 'linear' } }];
    }
    inserted.push({ frame: frameAt(prop, from.t + p.t * span, value), into: spanOf('ease' in p ? p.ease : undefined) });
  }
  return [...inserted, { frame: to, into: spanOf(ends ? last.ease : undefined) }];
}

/** A track's points, a discrete span among others written as a hold and a jump, and its calcMode. */
function pointsOf(prop: string, frames: readonly Frame[], lossy: () => void): { points: Point[]; mode: Exclude<Mode, 'hold'> } {
  let points: Point[] = [{ frame: frames[0], into: { mode: 'hold' } }];
  for (let i = 1; i < frames.length; i++) points.push(...spanPoints(prop, frames[i - 1], frames[i], lossy));
  points = points.filter((p, i) => i === 0 || p.frame.t !== points[i - 1].frame.t || p.frame.text !== points[i - 1].frame.text);
  const modes = new Set(points.map((p) => p.into.mode).filter((m) => m !== 'hold'));
  if (modes.has('discrete') && modes.size > 1) {
    points = points.flatMap((p, i) => (p.into.mode === 'discrete'
      ? [{ frame: { ...points[i - 1].frame, t: p.frame.t }, into: { mode: 'hold' } }, { frame: p.frame, into: { mode: 'hold' } }]
      : [p]));
    modes.delete('discrete');
  }
  const mode = modes.has('discrete') ? 'discrete' : modes.has('spline') ? 'spline' : 'linear';
  return { points, mode };
}

/** `t` as a fraction of `duration`, both in ms, to the microsecond, so keys apart in time stay apart as written. */
function keyTimeText(t: number, duration: number): string {
  const decimals = Math.max(0, Math.ceil(Math.log10(duration))) + 3;
  return (t / duration).toFixed(decimals).replace(/\.?0+$/, '');
}

/** One track as an `<animate>`, or a `<set>` where it never moves. */
function animateOf({ id, prop, still, frames, composite }: PlannedTrack, duration: number, timing: string, warn: Warn): string {
  if (still !== undefined) return `<set attributeName="${escapeAttr(prop)}" to="${escapeAttr(still.text)}"${timing}/>`;
  let lossy = false;
  const { points, mode } = pointsOf(prop, frames, () => { lossy = true; });
  if (lossy) warn(`${id}.${prop} eases between values SMIL cannot blend by an easing it has no form for; it is written as a linear tween`);
  const attrs: [string, string][] = [['attributeName', prop]];
  if (mode !== 'linear') attrs.push(['calcMode', mode]);
  attrs.push(['values', points.map((p) => p.frame.text).join(';')], ['keyTimes', points.map((p) => keyTimeText(p.frame.t, duration)).join(';')]);
  if (mode === 'spline') attrs.push(['keySplines', points.slice(1).map((p) => p.into.keySpline ?? LINEAR_SPLINE).join(';')]);
  if (composite === 'add') attrs.push(['additive', 'sum']);
  return `<animate ${attrs.map(([k, v]) => `${k}="${escapeAttr(v)}"`).join(' ')}${timing}/>`;
}

/** Each node's animation elements for `plan`. */
function animationsOf({ duration, passes, tracks }: ClipPlan, warn: Warn): Map<string, string> {
  const timing = duration > 0
    ? ` dur="${numText(duration)}ms" repeatCount="${passes === Infinity ? 'indefinite' : numText(passes)}" fill="freeze"`
    : ' fill="freeze"';
  const out = new Map<string, string>();
  for (const track of tracks) {
    if (track.frames.some((f) => f.text.includes(';'))) {
      warn(`${track.id}.${track.prop} holds a value with a ";", which a SMIL values list cannot; it is skipped`);
      continue;
    }
    out.set(track.id, (out.get(track.id) ?? '') + animateOf(track, duration, timing, warn));
  }
  return out;
}

/**
 * `nodes` as an SVG document animated by `clip` in SMIL. Each sampled track `<id>.<attribute>`
 * becomes an `<animate>` inside the node with that id, for the clip's duration (else to its last
 * key), as often as its `loop` says, frozen at its end; a track that never moves is a `<set>`.
 * Trim tracks are drawn as a dash on `pathLength="1"` (see `dashTracksOf`). A track this cannot
 * write, or whose id no node has, is skipped with a warning through `opts.onWarn`; `opts.decorate`
 * is kept and added to. SMIL has no media query, so the file plays for a viewer who asks for
 * reduced motion too; `serializeCssAnimatedSvg` can show such a viewer the end instead.
 */
export function serializeSmilAnimatedSvg(nodes: SvgNode[], clip: Clip, opts: SerializeOptions = {}): string {
  return serializeAnimated(nodes, clip, opts, 'SMIL', (plan, warn) => {
    const animations = animationsOf(plan, warn);
    return { childrenOf: (id) => animations.get(id) };
  });
}
