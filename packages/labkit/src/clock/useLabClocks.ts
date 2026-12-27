import { type ClockRegistry, createClockRegistry } from '@weasel-js/clock';
import { useClockLoop } from '@weasel-js/clock/react';
import { onLeave, type RecordCache } from '@weasel-js/storage';
import { useEffect, useRef } from 'react';
import { valueRecord } from '../state/labRecords';
import {
  type ClockCapability,
  type ClockPosition,
  clockPosition,
  reopenTrialClock,
  restorePosition,
} from './trialClock';

const LAB_CLOCK_RECORD = valueRecord(null, 'lk-lab-clock');

interface LabClock {
  clocks: ClockRegistry;
  opened: ClockCapability | undefined;
  reopenAt: ClockPosition | null;
  /** The record does not say where the clock opened: a stored position it refused, or one counted in another span. */
  unrecorded: boolean;
}

function openLabClock(spec: ClockCapability | undefined, records: RecordCache): LabClock {
  const at = records.get(LAB_CLOCK_RECORD) as ClockPosition | undefined;
  const lab = spec ? reopenTrialClock(spec, at) : null;
  return {
    clocks: createClockRegistry(lab?.handle ?? null),
    opened: spec,
    reopenAt: lab?.reopenAt ?? null,
    unrecorded: lab !== null && at !== undefined && (lab.fresh || lab.moved),
  };
}

/** A lab's clocks, run by its one frame loop. With `spec`, the registry holds
 *  the lab's own clock, reopened where `records` kept it and kept there since;
 *  a position its span does not reach yet is held until the span grows to it.
 *  `spec` is read once, at mount. */
export function useLabClocks(
  spec: ClockCapability | undefined,
  records: RecordCache,
): ClockRegistry {
  // A ref, which StrictMode's second render reuses, where it calls a state initializer twice, and with it `mix`.
  const made = useRef<LabClock | null>(null);
  made.current ??= openLabClock(spec, records);
  const { clocks, opened, reopenAt, unrecorded } = made.current;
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
