import { type ClockRegistry, createClockRegistry } from '@weasel-js/clock';
import { useClockLoop } from '@weasel-js/clock/react';
import { onLeave, type RecordCache } from '@weasel-js/storage';
import { useEffect, useState } from 'react';
import { valueRecord } from '../state/labRecords';
import {
  type ClockCapability,
  type ClockPosition,
  clockPosition,
  reopenTrialClock,
  restorePosition,
} from './trialClock';

const LAB_CLOCK_RECORD = valueRecord(null, 'lk-lab-clock');

/** A lab's clocks, run by its one frame loop. With `spec`, the registry holds
 *  the lab's own clock, reopened where `records` kept it and kept there since;
 *  a position its span does not reach yet is held until the span grows to it.
 *  `spec` is read once, at mount. */
export function useLabClocks(
  spec: ClockCapability | undefined,
  records: RecordCache,
): ClockRegistry {
  const [{ clocks, opened, reopenAt, unrecorded }] = useState(() => {
    const at = records.get(LAB_CLOCK_RECORD) as ClockPosition | undefined;
    const lab = spec ? reopenTrialClock(spec, at) : null;
    return {
      clocks: createClockRegistry(lab?.handle ?? null),
      opened: spec,
      reopenAt: lab?.reopenAt ?? null,
      // A position refused leaves the record to say where the clock opened.
      unrecorded: lab?.fresh === true && at !== undefined,
    };
  });
  useEffect(() => {
    const lab = clocks.shared;
    if (!lab) return;
    // Against the declaration the clock was made from, so a later `spec` is not recorded as an override.
    const write = () =>
      records.set(
        LAB_CLOCK_RECORD,
        clockPosition(lab.clock, opened?.duration, opened?.origin, opened?.loop),
      );
    // The record keeps a position the clock waits for until it comes back to it or is moved elsewhere.
    const restore = reopenAt ? restorePosition(lab, reopenAt, write) : null;
    const changed = () => {
      if (restore?.pending() == null) write();
    };
    if (unrecorded) write();
    // Captured, so a playing clock's place lands ahead of the records' own flush as the page goes.
    const stopLeave = onLeave(() => lab.clock.rate !== 0 && write(), { capture: true });
    const stop = lab.clock.subscribe(changed);
    return () => {
      restore?.release();
      stopLeave();
      stop();
    };
  }, [clocks, opened, records, reopenAt, unrecorded]);
  useClockLoop(clocks);
  return clocks;
}
