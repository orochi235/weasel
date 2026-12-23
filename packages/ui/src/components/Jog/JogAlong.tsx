import { useMemo, useRef, type ReactElement, type ReactNode } from 'react';
import { runLength, trackRun, type TrackShape } from '@weasel-js/geom';
import type { RunAlign } from '../Along/alongContext';
import { RunScope } from '../Run';
import { useItemLengths, useRunGap } from '../Along/useItemLengths';
import { useRunRow } from '../Along/useRunRow';
import type { JogParts } from './Jog';
import { scrubShapeFor } from './jogScrub';
import s from './JogAlong.module.css';

/** Px the scrubber keeps along a run too short for it, as a straight Jog's does. */
const SCRUB_MIN = 80;

/** The longest a caption lies along a run with `left` px free of the other parts, sharing it with a scrubber as a
 *  straight Jog's does. */
const captionRoom = (left: number, scrubs: boolean): number =>
  Math.max(0, scrubs ? Math.min(left / 2, left - SCRUB_MIN) : left);

/** The attribute a Jog part lies on its run under. */
const JOG_PART = 'data-jog-part';

type PartKey = 'prev' | 'play' | 'next' | 'scrub' | 'readout' | 'caption';

const jogKeyOf = (child: Element): string | null => child.getAttribute(JOG_PART);

/**
 * A Jog laid along a curved shape: buttons, readout and caption each centered on their spot and tipped to it, in reading
 * order. The scrubber takes the stretch of the run the rest leave, and follows it; a caption too long for its share is cut short.
 */
export function JogAlong({ parts, shape, align, className, held }: {
  parts: JogParts;
  shape: TrackShape;
  align: RunAlign;
  className?: string | undefined;
  held?: 'disabled' | 'readOnly' | undefined;
}): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const run = useMemo(() => trackRun(shape), [shape]);
  const scrubs = parts.scrub !== null;
  const order: PartKey[] = ['prev', 'play', 'next', ...(scrubs ? ['scrub' as const] : []), 'readout', ...(parts.caption != null ? ['caption' as const] : [])];
  const drawn = order.filter((key) => key !== 'scrub');
  const lengths = useItemLengths(root, drawn, jogKeyOf);
  const gap = useRunGap(root);

  const others = runLength(drawn.map((key) => (key === 'caption' ? 0 : lengths.get(key) ?? 0)), gap) + (scrubs ? gap : 0);
  const captionMax = captionRoom(run.length - others, scrubs);
  const rest = runLength(drawn.map((key) => lengths.get(key) ?? 0), gap) + (scrubs ? gap : 0);
  const scrubLength = Math.max(SCRUB_MIN, run.length - rest);
  const row = useRunRow({ root, keyOf: jogKeyOf, keys: order, run, lengths: order.map((key) => (key === 'scrub' ? scrubLength : lengths.get(key) ?? 0)), gap, align, overflow: 'center' });
  // Rounded, so a re-render that moves nothing hands the scrubber the same shape and it does not re-measure.
  const center = scrubs ? Math.round(row.place(order.indexOf('scrub')).at * run.length * 1e3) / 1e3 : 0;
  const scrubShape = useMemo<TrackShape | undefined>(
    () => (scrubs ? scrubShapeFor(run, center - scrubLength / 2, center + scrubLength / 2, SCRUB_MIN) : undefined),
    [scrubs, run, center, scrubLength],
  );

  const part = (key: PartKey, node: ReactNode) => {
    const { className: item, style } = row.place(order.indexOf(key));
    return (
      <span className={item} {...{ [JOG_PART]: key }} style={key === 'caption' ? { ...style, maxInlineSize: captionMax } : style}>
        {node}
      </span>
    );
  };

  return (
    <div ref={root} className={[s.root, className].filter(Boolean).join(' ')} data-shape={shape.kind} dir="ltr" data-held={held}>
      <RunScope fresh>
        {part('prev', parts.prev)}
        {part('play', parts.play)}
        {part('next', parts.next)}
        {parts.scrub?.(scrubShape)}
        {part('readout', parts.readout)}
        {parts.caption != null && part('caption', parts.caption)}
      </RunScope>
    </div>
  );
}
