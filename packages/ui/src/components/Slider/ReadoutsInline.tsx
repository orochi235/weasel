import { useLayoutEffect, useRef, type ReactElement } from 'react';
import { isShown, useResizeWatchLater, type Readout } from './ReadoutsBelow';
import { hasLayout } from './hasLayout';
import s from './Slider.module.css';

const itemsIn = (line: HTMLElement | null) => [...(line?.querySelectorAll<HTMLElement>(':scope > [data-readout-item]') ?? [])];

/** Shows each separator that stands between two shown values, and marks the readout empty when none is shown. With no
 *  layout to measure (jsdom, a hidden panel) every value counts as shown. */
function markShown(line: HTMLElement): void {
  const laidOut = hasLayout(line);
  const items = itemsIn(line);
  const shown = items.map((item) => {
    const value = item.querySelector<HTMLElement>(':scope > [data-readout-value]');
    return !laidOut || (value !== null && isShown(value));
  });
  items.forEach((item, i) => {
    item.toggleAttribute('data-empty', !shown[i]);
    item.querySelector(':scope > [data-readout-sep]')?.toggleAttribute('data-hidden', !(shown[i] && shown.slice(i + 1).includes(true)));
  });
  line.toggleAttribute('data-empty', !shown.includes(true));
}

/** Every thumb's readout in one line beside the track, a separator between each two that draw something. One that draws
 *  nothing takes no room, and with none drawn the readout takes none either. Each value keeps its separator after it,
 *  in one box, which is what a long readout wraps between. */
export function ReadoutsInline({ readouts }: { readouts: readonly Readout[] }): ReactElement {
  const ref = useRef<HTMLSpanElement | null>(null);
  const mark = () => {
    if (ref.current) markShown(ref.current);
  };
  useLayoutEffect(mark);
  // A value can fill or empty without a render: a custom readout's own state. Each sits in a box that resizes with it.
  // Marked a frame later: a separator shown or hidden resizes the box it sits in.
  useResizeWatchLater(() => [ref.current?.parentElement ?? null, ...itemsIn(ref.current)], mark);
  return (
    <span ref={ref} data-readout="inline" className={s.readoutInline}>
      {readouts.map((r, i) => (
        <span key={r.key} className={s.readoutItem} data-readout-item="">
          <span data-readout-value="">{r.content}</span>
          {i < readouts.length - 1 && <span className={s.readoutSep} data-readout-sep="">{' / '}</span>}
        </span>
      ))}
    </span>
  );
}
