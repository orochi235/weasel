import { useLayoutEffect, useRef, type HTMLAttributes, type ReactElement, type RefObject } from 'react';
import type { Span } from '@weasel-js/ui-input';
import { atFraction, atIn, placeSpans, spokenAt, stripWindow, type SpanStripSpan } from './spanLayout';
import { SpanSegments } from './SpanSegments';
import { SpanPlayhead, SpanSeams } from './SpanMarks';
import { useSpanSeek } from './useSpanSeek';
import { useControlHold } from '../Disabled/controlHold';
import type { HoldProps } from '../Disabled';
import s from './SpanStrip.module.css';

/** Props for `<SpanStrip>`. */
export interface SpanStripProps extends HoldProps {
  /** Each placed at its `start`, or end to end where they give none. */
  spans: readonly SpanStripSpan[];
  /** The span of time the strip shows, in ms. Default: from 0 to where the last span ends. */
  window?: Span;
  /** The playhead, in the strip's time. Left of it, each span is filled in its color. */
  at: number;
  /** Given, the strip is a slider: a press or drag seeks with `held` true, and letting go seeks with it false.
   *  Not given, it only shows where `at` is. */
  onSeek?: (ms: number, held: boolean) => void;
  /** The identity of what is being sought. Changing it cancels an active seek on the previous owner. */
  owner?: unknown;
  'aria-label': string;
  /** What a screen reader says of `at`. Default: the span it is in, and how far along the strip. */
  valueText?: string;
  className?: string;
}

/**
 * Spans of time on one track, with a playhead: the stretch behind the playhead is filled in each span's own color,
 * and a dotted seam marks where each span ends. A meter, or with `onSeek` a slider.
 */
export function SpanStrip(props: SpanStripProps): ReactElement {
  const win = stripWindow(props.spans, props.window);
  if (props.onSeek) return <SeekableStrip {...props} win={win} />;
  return <StripSurface {...props} win={win} />;
}

function SeekableStrip(props: SpanStripProps & { win: Span }): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const hold = useControlHold(props);
  const seek = useSpanSeek(ref, props.win, props.at, props.onSeek, props.owner, hold.refuses);
  return hold.wrap(
    <StripSurface
      {...props}
      surfaceRef={ref}
      slider={{
        ...seek, ...hold.focus, tabIndex: hold.tabIndex(0),
        'data-seekable': hold.refuses ? undefined : 'true',
      }}
    />,
  );
}

interface StripSurfaceProps extends SpanStripProps {
  win: Span;
  surfaceRef?: RefObject<HTMLDivElement | null>;
  slider?: HTMLAttributes<HTMLDivElement> & { 'data-seekable'?: 'true' };
}

function StripSurface({
  spans, win, at, 'aria-label': label, valueText, className, surfaceRef, slider,
}: StripSurfaceProps): ReactElement {
  const ownRef = useRef<HTMLDivElement>(null);
  const ref = surfaceRef ?? ownRef;
  const placed = placeSpans(spans, win);
  const fraction = atFraction(win, at);
  useLayoutEffect(() => { ref.current?.style.setProperty('--at', fraction.toFixed(5)); }, [ref, fraction]);
  return (
    <div
      ref={ref}
      className={className ? `${s.strip} ${className}` : s.strip}
      role={slider ? 'slider' : 'meter'}
      aria-label={label}
      aria-valuemin={win.from}
      aria-valuemax={win.to}
      aria-valuenow={atIn(win, at)}
      aria-valuetext={valueText ?? spokenAt(placed, win, at)}
      {...slider}
    >
      <SpanSegments placed={placed} at={fraction} />
      <SpanSeams placed={placed} />
      <SpanPlayhead />
    </div>
  );
}
