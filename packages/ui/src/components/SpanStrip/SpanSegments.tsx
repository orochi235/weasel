import type { ReactElement } from 'react';
import { repeatKeys } from '../../repeatKeys';
import { clamp01, type PlacedSpan } from './spanLayout';
import s from './SpanStrip.module.css';

/** Where a segment sits and its color are the things about it no class can name, so they ride custom properties. */
function place(el: HTMLElement | null, { span, from, share, shownFrom, visible, track, trackSpan, tracks }: PlacedSpan): void {
  if (!el) return;
  el.style.setProperty('--span-track', String(track));
  el.style.setProperty('--span-tracks', String(tracks));
  el.style.setProperty('--span-track-span', String(trackSpan));
  el.style.setProperty('--span-from', from.toFixed(5));
  el.style.setProperty('--span-share', share.toFixed(5));
  el.style.setProperty('--span-inset', (visible ? shownFrom - from : 0).toFixed(5));
  el.style.setProperty('--span-fill', clamp01(span.fill ?? 1).toFixed(4));
  if (span.color) el.style.setProperty('--span-color', span.color);
  else el.style.removeProperty('--span-color');
  if (span.ink) el.style.setProperty('--span-ink', span.ink);
  else el.style.removeProperty('--span-ink');
}

/** Whether the fill lies under the start of the label: the playhead and the span's own fill both pass where the window
 *  shows it begin. */
const playedAtLabel = ({ span, visible, from, share, shownFrom }: PlacedSpan, at: number): boolean =>
  visible && at > shownFrom && from + share * clamp01(span.fill ?? 1) > shownFrom;

/** One span as a unit: its tint, its fill, then its label, so a later span paints wholly above an earlier one. The fill
 *  carries an inert copy of the label in the fill's ink, so nothing in a span's content can be reached through it: a
 *  click, focus, and assistive tech all find the one live copy underneath. */
function Segment({ placed, at }: { placed: PlacedSpan; at: number }): ReactElement {
  const { span } = placed;
  const content = span.content ?? span.label;
  return (
    <span
      ref={(el) => place(el, placed)} className={s.segment} data-state={span.state ?? 'pending'} data-open={placed.open ? '' : undefined}
      data-played={playedAtLabel(placed, at) ? '' : undefined} inert={!placed.visible} title={span.title ?? span.label}
    >
      <span className={s.label}>{content}</span>
      <span className={s.fill} data-fill="" aria-hidden="true" inert>
        <span className={s.label}>{content}</span>
      </span>
    </span>
  );
}

/** A React key per span: its `id`, which a run may repeat. */
export const spanKeys = (placed: readonly PlacedSpan[]): string[] => repeatKeys(placed, (p) => p.span.id);

/** The spans in placed order, each tinted in its color and filled in it up to the lesser of the playhead (`at`, a
 *  fraction of the window) and its own `fill`. */
export function SpanSegments({ placed, at }: { placed: readonly PlacedSpan[]; at: number }): ReactElement {
  const keys = spanKeys(placed);
  return <>{placed.map((p, i) => <Segment key={keys[i]} placed={p} at={at} />)}</>;
}
