import type { ReactElement } from 'react';
import type { Readout } from './ReadoutsBelow';
import s from './Slider.module.css';

/** Every thumb's readout in one line beside the track. */
export function ReadoutsInline({ readouts }: { readouts: readonly Readout[] }): ReactElement {
  return (
    <span data-readout="inline" className={s.readoutInline}>
      {readouts.map((r, i) => (
        <span key={r.key}>{i > 0 ? ' / ' : ''}{r.content}</span>
      ))}
    </span>
  );
}
