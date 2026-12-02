import { type ClockRegistry, createClockRegistry, holdPosition } from '@weasel-js/clock';
import { useClockLoop } from '@weasel-js/clock/react';
import { onLeave, type RecordCache } from '@weasel-js/storage';
import { useEffect, useState } from 'react';
import { valueRecord } from '../state/labRecords';
import {
  type ClockCapability,
  type ClockPosition,
  clockPosition,
  reopenTrialClock,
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
  const [{ clocks, opened, reopenAt }] = useState(() => {
    const at = records.get(LAB_CLOCK_RECORD) as ClockPosition | undefined;
    const lab = spec ? reopenTrialClock(spec, at) : null;
    return {
      clocks: createClockRegistry(lab),
      opened: spec,
      reopenAt: lab && at && lab.clock.elapsed !== at.elapsed ? at : null,
    };
  });
  useEffect(() => {
    const lab = clocks.shared;
    if (!lab || !reopenAt) return;
    return holdPosition(lab, reopenAt).release;
  }, [clocks, reopenAt]);
  useEffect(() => {
    const lab = clocks.shared;
    if (!lab) return;
    // Against the declaration the clock was made from, so a later `spec` is not recorded as an override.
    const write = () =>
      records.set(
        LAB_CLOCK_RECORD,
        clockPosition(lab.clock, opened?.duration, opened?.origin, opened?.loop),
      );
    // Captured, so a playing clock's place lands ahead of the records' own flush as the page goes.
    const stopLeave = onLeave(() => lab.clock.rate !== 0 && write(), { capture: true });
    const stop = lab.clock.subscribe(write);
    return () => {
      stopLeave();
      stop();
    };
  }, [clocks, opened, records]);
  useClockLoop(clocks);
  return clocks;
}
