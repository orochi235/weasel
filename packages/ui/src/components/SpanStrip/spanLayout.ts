import type { ReactNode } from 'react';
import { spanFraction, spanShare, spanValue, type Span } from '@weasel-js/ui-input';

/** Where a span stands: not begun, under way, finished, or stopped short. */
export type SpanState = 'pending' | 'active' | 'done' | 'failed';

/** One stretch of a `SpanStrip`. */
export interface SpanStripSpan {
  id: string;
  /** Shown in the segment, cut short with an ellipsis where it does not fit. */
  label: string;
  /** What the segment shows in place of `label`, so part of it can be marked up; `label` stays its words for the
   *  tooltip and for screen readers. It renders twice, once more in the inert copy the played fill is drawn in, so it
   *  must be presentational: no effects, data loading, or fixed ids. Default: `label`. */
  content?: ReactNode;
  /** Its length; a negative or NaN one counts as none. */
  ms: number;
  /** Where it begins, in the strip's time. Default: where the spans before it on its tracks end, the latest of them, or the window's start. */
  start?: number;
  /** Any CSS color, `var(--…)` included, that fills the played part of it and tints the rest. Default: the accent. */
  color?: string;
  /** Its label's color, filled or not, except where nothing follows it on its stripe: there the unfilled label runs on
   *  past its end over the track, so it keeps the foreground. Default: the foreground over the track, and whichever of
   *  black or white reads on `color` where filled. */
  ink?: string;
  /** How much of it the played layer fills, 0 to 1, from its start: progress inside the span, apart from where the
   *  playhead is. A NaN one fills none. Default: 1. */
  fill?: number;
  /** Default: `'pending'`, drawn dimmed. */
  state?: SpanState;
  /** The segment's tooltip. Default: `label`. */
  title?: string;
  /** Which stripe of the strip it runs along, from 0 at the top: a strip with spans on several tracks splits its height
   *  into that many stripes, and each track's spans follow one another apart from the rest. Default: 0. */
  track?: number;
  /** How many tracks it covers, from its own down, as a table cell's `rowSpan` does. Default: 1. */
  trackSpan?: number;
}

/** A span where the strip draws it: its start and length as fractions of the window. */
export interface PlacedSpan {
  readonly span: SpanStripSpan;
  readonly start: number;
  readonly end: number;
  readonly from: number;
  readonly share: number;
  /** Its first stripe, how many it covers, and how many the strip has. */
  readonly track: number;
  readonly trackSpan: number;
  readonly tracks: number;
  /** Some positive length of it lies inside the window. A span with none, a zero-length one included, paints nothing and
   *  takes no focus. */
  readonly visible: boolean;
  /** Where the part of it the window shows starts, as a fraction of the window: `from`, or 0 for a span begun before the
   *  window. Its label starts here; its box and fill keep `from` and `share`. */
  readonly shownFrom: number;
  /** The span is visible and every stripe it covers is empty past its end, so its label may run on. */
  readonly open: boolean;
}

const lengthOf = (span: SpanStripSpan): number => (span.ms > 0 ? span.ms : 0);

const trackOf = (span: SpanStripSpan): number => Math.max(0, Math.floor(span.track ?? 0));
const trackSpanOf = (span: SpanStripSpan): number => Math.max(1, Math.floor(span.trackSpan ?? 1));
const coveredBy = (span: SpanStripSpan): number[] => Array.from({ length: trackSpanOf(span) }, (_, i) => trackOf(span) + i);

interface Timed { span: SpanStripSpan; start: number; end: number }

/** Each span's start and end in the strip's time, every one without a `start` following the latest end on the tracks
 *  it covers. */
function timed(spans: readonly SpanStripSpan[], origin: number): Timed[] {
  const cursors = new Map<number, number>();
  return spans.map((span) => {
    const covered = coveredBy(span);
    const preceding = covered.flatMap((t) => {
      const cursor = cursors.get(t);
      return cursor === undefined ? [] : [cursor];
    });
    const start = span.start ?? (preceding.length ? Math.max(...preceding) : origin);
    const end = start + lengthOf(span);
    for (const t of covered) cursors.set(t, Math.max(cursors.get(t) ?? -Infinity, end));
    return { span, start, end };
  });
}

/** The window a strip shows: `window` as given, or else from 0 to where the last span ends. */
export function stripWindow(spans: readonly SpanStripSpan[], window?: Span): Span {
  if (window) return window;
  let to = 0;
  for (const t of timed(spans, 0)) to = Math.max(to, t.end);
  return { from: 0, to };
}

interface Latest { first: number; by: number; second: number }

const overlapsWindow = ({ start, end }: Timed, win: Span): boolean =>
  Math.min(end, win.to) > Math.max(start, win.from);

function latestByStripe(all: readonly Timed[], edge: 'start' | 'end', win: Span): Map<number, Latest> {
  const latest = new Map<number, Latest>();
  all.forEach((timed, i) => {
    const value = edge === 'start' ? timed.start : timed.end;
    if (!overlapsWindow(timed, win)) return;
    for (const t of coveredBy(timed.span)) {
      const l = latest.get(t);
      if (!l) latest.set(t, { first: value, by: i, second: -Infinity });
      else if (value >= l.first) latest.set(t, { first: value, by: i, second: l.first });
      else if (value > l.second) l.second = value;
    }
  });
  return latest;
}

const otherEdge = (latest: Latest | undefined, i: number): number =>
  latest === undefined ? -Infinity : latest.by === i ? latest.second : latest.first;

/** Every span placed along `win`, a fraction of it from its start and a fraction long. */
export function placeSpans(spans: readonly SpanStripSpan[], win: Span): PlacedSpan[] {
  let tracks = 1;
  for (const span of spans) tracks = Math.max(tracks, trackOf(span) + trackSpanOf(span));
  const all = timed(spans, win.from);
  const starts = latestByStripe(all, 'start', win);
  const ends = latestByStripe(all, 'end', win);
  const occupiedPast = (i: number, end: number, span: SpanStripSpan) => coveredBy(span).some((t) =>
    otherEdge(starts.get(t), i) >= end || otherEdge(ends.get(t), i) > end);

  return all.map((timed, i) => {
    const { span, start, end } = timed;
    const from = spanFraction(win, start);
    const visible = overlapsWindow(timed, win);
    return {
      span, start, end, from, share: spanShare(win, end - start),
      track: trackOf(span), trackSpan: trackSpanOf(span), tracks,
      visible, shownFrom: from > 0 ? from : 0,
      open: visible && !occupiedPast(i, end, span),
    };
  });
}

/** `f` held between 0 and 1, a NaN as 0. */
export const clamp01 = (f: number): number => (f > 0 ? Math.min(1, f) : 0);

/** Where `at` sits along `win`, held between 0 and 1. */
export const atFraction = (win: Span, at: number): number => clamp01(spanFraction(win, at));

/** `at` held inside `win`, a NaN at its start. */
export const atIn = (win: Span, at: number): number => (at > win.from ? Math.min(win.to, at) : win.from);

/** The time at fraction `f` of `win`, held inside it. */
export const msAtFraction = (win: Span, f: number): number => spanValue(win, clamp01(f));

/** The span holding `at`, or else the last one to start before it. */
export function spanAt(placed: readonly PlacedSpan[], at: number): SpanStripSpan | undefined {
  let stripe: number | undefined;
  let holding: PlacedSpan | undefined;
  let latest: PlacedSpan | undefined;
  for (const p of placed) {
    if (!p.visible || !(p.start <= at)) continue;
    if (!latest || p.start > latest.start) latest = p;
    if (at >= p.end) continue;
    stripe ??= p.track;
    if (p.track <= stripe && stripe < p.track + p.trackSpan) holding = p;
  }
  return (holding ?? latest)?.span;
}

/** How a screen reader says where `at` is, held inside `win` as the playhead is, when the caller gives no words of its
 *  own: `fix, 40% through`. */
export function spokenAt(placed: readonly PlacedSpan[], win: Span, at: number): string {
  const span = spanAt(placed, atIn(win, at));
  const pct = `${Math.round(atFraction(win, at) * 100)}% through`;
  return span ? `${span.label}, ${pct}` : pct;
}
