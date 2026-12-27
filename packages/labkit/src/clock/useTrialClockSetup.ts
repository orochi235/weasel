import type { PlayheadHold } from '@weasel-js/clock';
import { useLatest } from '@weasel-js/core';
import { createEmitter } from '@weasel-js/registry';
import { onLeave } from '@weasel-js/storage';
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useStore } from 'zustand/react';
import type { Instrument } from '../instrument/types';
import type { LabStore } from '../state/store';
import { type TrialRestarts, trialRestarts } from '../state/trialRestarts';
import type { TrialRecord } from '../state/types';
import { ClockRegistryContext, NO_CLOCK, PENDING_CLOCK } from './contexts';
import { carryTransportHold } from './transportHold';
import {
  type ClockCapability,
  type ClockPosition,
  clockPosition,
  createTrialClock,
  declaredClock,
  declaredShape,
  openingShape,
  reopenTrialClock,
  restorePosition,
  type TrialClockHandle,
} from './trialClock';
import { trialClockDeclarations } from './trialDeclarations';

interface Held {
  handle: TrialClockHandle;
  /** Where a reopened clock stood, when its first run could not reach it. */
  reopenAt: ClockPosition | null;
  /** The declaration the clock opened from. */
  declared: ClockCapability;
  /** The trial's record does not say where the clock opened, so the clock writes it. */
  unrecorded: boolean;
}

/** A clock opened from `spec` at `at`; `stored` says the trial's record holds a position, which a clock opened
 *  fresh replaces. */
function open(spec: ClockCapability, at: ClockPosition | undefined, stored = false): Held {
  const { handle, reopenAt, fresh } = reopenTrialClock(spec, at);
  return { handle, reopenAt, declared: spec, unrecorded: fresh && stored };
}

/** The hold a clock waits for its `reopenAt` with, while the effect that keeps the trial's record has one. */
const restores = new WeakMap<TrialClockHandle, PlayheadHold>();

/** `at` as a clock declared `spec` can take it up: one that cannot run backward drops a backward rate, and a ramp to
 *  one, and keeps its place. */
function playable(spec: ClockCapability, at: ClockPosition): ClockPosition {
  if (spec.seekable !== false) return at;
  const { ramp, ...rest } = at;
  return { ...rest, rate: Math.max(at.rate, 0), ...(ramp && ramp.to >= 0 ? { ramp } : {}) };
}

/** `held`'s clock, last declared `from`, opened again from `spec` where it stands, or at the stored position it
 *  still waits for. */
function reopen(held: Held, from: ClockCapability, spec: ClockCapability): Held {
  const waiting = restores.get(held.handle)?.pending() != null ? held.reopenAt : null;
  const at = waiting ?? standing(held, from, spec);
  // Recorded against `from`, which a reload would read against `spec`.
  return { ...open(spec, playable(spec, at)), unrecorded: true };
}

/** Where `held`'s clock, last declared `from`, stands, for a clock opened from `spec`: carried as `declare` carries
 *  a clock it keeps, in the same pass at the same time shown in it, with a loop set since unless `spec` declares
 *  another. */
function standing(held: Held, from: ClockCapability, spec: ClockCapability): ClockPosition {
  const recorded = clockPosition(held.handle.clock, from.duration, from.origin, from.loop);
  if (declaredShape(from) === declaredShape(spec)) return recorded;
  try {
    const scratch = createTrialClock(
      { ...from, mix: undefined, start: 0, seekable: true },
      recorded,
    );
    scratch.declare(spec);
    return clockPosition(scratch.clock, spec.duration, spec.origin, spec.loop);
  } catch {
    return recorded;
  }
}

/** Where {@link useSeededClock} keeps its clock, outside React state. Shaped
 *  for `useSyncExternalStore`. */
function createSlot() {
  let held: Held | null = null;
  const changed = createEmitter();
  return {
    get: (): Held | null => held,
    set(next: Held | null): void {
      if (next === held) return;
      held = next;
      changed.emit();
    },
    subscribe: changed.subscribe,
  };
}

/**
 * The clock `make` opens while `opening` is not null, made in a layout effect so a render
 * makes none and StrictMode's second effect pass reuses the first one's. It
 * opens at `seed` when it is the first of the mount, or when `seed` changed
 * while there was none; else fresh. A new
 * `opening` while there is one has `remake` open it again. New `restarts` start it over whatever stood before: a
 * snapshot loaded over the trial opens it again at `seed`, and a Reset has `rewind` start the clock itself over, or
 * opens it fresh where `opening` changed too, with `carry` handed each clock replaced. One that lands with no `opening`
 * holds for the next clock. `current` reads the clock as it stands, which a layout effect after this one's sees before
 * React renders again.
 */
function useSeededClock(
  opening: string | null,
  seed: ClockPosition | undefined,
  restarts: TrialRestarts,
  hooks: {
    make: (at: ClockPosition | undefined) => Held | null;
    remake: (held: Held) => Held | null;
    rewind: (held: Held) => void;
    carry: (from: Held, to: Held) => void;
  },
): { held: Held | null; current: () => Held | null } {
  const [slot] = useState(createSlot);
  const held = useSyncExternalStore(slot.subscribe, slot.get, slot.get);
  /** The seed as the last clock was dropped; null before the mount's first. */
  const dropped = useRef<{ seed: ClockPosition | undefined } | null>(null);
  const openedFor = useRef<string | null>(null);
  const seen = useRef(restarts);
  const latest = useLatest({ ...hooks, seed });
  useLayoutEffect(() => {
    const { make, remake, rewind, carry, seed } = latest.current;
    const now = slot.get();
    const restart = seen.current === restarts ? null : restarts.last;
    seen.current = restarts;
    if (opening === null) {
      if (now) dropped.current = { seed };
      if (restart) dropped.current = null;
      slot.set(null);
      return;
    }
    if (restart) {
      const kept = openedFor.current === opening;
      openedFor.current = opening;
      if (now && kept && restart === 'reset') {
        rewind(now);
        return;
      }
      // The loaded record says where the clock stands, or that it opens fresh, whatever this one did.
      const next = make(restart === 'load' ? seed : undefined);
      if (now && next) carry(now, next);
      slot.set(next);
      return;
    }
    if (now && openedFor.current === opening) return;
    openedFor.current = opening;
    if (now) slot.set(remake(now));
    else
      slot.set(make(dropped.current === null || dropped.current.seed !== seed ? seed : undefined));
  }, [opening, restarts, latest, slot]);
  return { held: opening === null ? null : held, current: slot.get };
}

interface Args {
  instrument: Instrument;
  config: unknown;
  record: TrialRecord;
  store: LabStore;
  /** The element showing the clock, which gates the shared frame loop. */
  target: () => Element | null;
}

/**
 * The trial's clock, from the instrument's `clock` (a function of `config` is
 * called every render). It is made when a declaration appears, kept across
 * edits that keep one (`declare` only), and dropped when it goes `null`.
 * `record.clock` seeds the first clock of a mount, and a later one when it was
 * written while there was none; a write while there is one, this tab's or
 * another's, leaves the clock where it stands. `provided` is what the trial
 * puts in `TrialClockContext`: the handle, {@link PENDING_CLOCK} for a
 * declared clock not made yet, which it is for the trial's first render, or
 * {@link NO_CLOCK} for a trial that declares none.
 */
export function useTrialClockSetup({ instrument, config, record, store, target }: Args): {
  handle: TrialClockHandle | null;
  provided: TrialClockHandle | typeof PENDING_CLOCK | typeof NO_CLOCK;
} {
  const clocks = useContext(ClockRegistryContext);
  const updateTrialClock = useStore(store, (s) => s.updateTrialClock);
  const onLab = instrument.clock === 'lab';
  const spec = declaredClock(instrument, config, record.id);
  if (onLab && !clocks?.shared)
    throw new Error(
      `[labkit] instrument "${instrument.name}" plays on the lab's clock, and its <Lab> declares no \`clock\``,
    );

  const declaredSpec = useLatest(spec);
  const storedClock = useLatest(record.clock);
  /** The declaration the clock last took up, by the handle it went to. */
  const lastDeclared = useRef<{
    handle: TrialClockHandle;
    shape: string;
    spec: ClockCapability;
  } | null>(null);
  /** Has `handle`'s clock take up `spec`, unless it opened from it or has already. */
  const takeUp = (handle: TrialClockHandle, spec: ClockCapability): void => {
    const shape = declaredShape(spec);
    const last = lastDeclared.current;
    lastDeclared.current = { handle, shape, spec };
    if (last?.handle === handle && last.shape !== shape) handle.declare(spec);
  };
  const { held, current } = useSeededClock(
    spec ? openingShape(spec) : null,
    record.clock,
    trialRestarts(store, record.id),
    {
      make: (at) => {
        const declared = declaredSpec.current;
        return declared ? open(declared, at, storedClock.current !== undefined) : null;
      },
      remake: (was) => {
        const declared = declaredSpec.current;
        const last = lastDeclared.current;
        const from = last?.handle === was.handle ? last.spec : was.declared;
        if (!declared) return null;
        const next = reopen(was, from, declared);
        carryTransportHold(was.handle.clock, next.handle.clock);
        return next;
      },
      rewind: ({ handle }) => {
        // Taken up first, so the clock goes to where the reset declaration opens.
        if (declaredSpec.current) takeUp(handle, declaredSpec.current);
        restores.get(handle)?.release();
        handle.reset();
      },
      carry: (was, next) => carryTransportHold(was.handle.clock, next.handle.clock),
    },
  );
  const handle = onLab ? (clocks?.shared ?? null) : (held?.handle ?? null);

  // What the lab reads for this trial's clock: the declaration taken up here, under the resolved config, rather than
  // one the lab would work out from the stored config. Every commit, so a save reads a function's latest spec.
  const declarations = trialClockDeclarations(store);
  const [owner] = useState(() => ({}));
  useLayoutEffect(() => {
    declarations.set(
      record.id,
      owner,
      onLab ? { kind: 'lab' } : spec ? { kind: 'own', spec } : { kind: 'none' },
    );
  });
  useLayoutEffect(
    () => () => declarations.delete(record.id, owner),
    [declarations, record.id, owner],
  );

  useLayoutEffect(() => {
    // `held` may be gone already: a reopen earlier in this commit opened its replacement from `spec`.
    const now = current();
    if (now && spec) takeUp(now.handle, spec);
    else lastDeclared.current = null;
  });

  useEffect(() => {
    if (!handle || !clocks) return;
    return clocks.register(record.id, handle, onLab ? undefined : target);
  }, [clocks, handle, record.id, target, onLab]);

  useEffect(() => {
    if (!handle || onLab) return;
    const { clock } = handle;
    const write = () =>
      updateTrialClock(
        record.id,
        clockPosition(
          clock,
          declaredSpec.current?.duration,
          declaredSpec.current?.origin,
          declaredSpec.current?.loop,
        ),
      );
    // The record keeps a position the clock waits for until it comes back to it or is moved elsewhere.
    const own = held?.handle === handle ? held : null;
    const restore = own?.reopenAt ? restorePosition(handle, own.reopenAt, write) : null;
    if (restore) restores.set(handle, restore);
    const changed = () => {
      if (restore?.pending() == null) write();
    };
    if (own?.unrecorded) changed();
    // A playing clock notifies only when its run changes, so where it stands is written again as the page goes;
    // captured, so it lands ahead of the lab storage's own flush.
    const stopLeave = onLeave(() => clock.rate !== 0 && write(), { capture: true });
    const stop = clock.subscribe(changed);
    return () => {
      if (restores.get(handle) === restore) restores.delete(handle);
      restore?.release();
      stopLeave();
      stop();
    };
  }, [handle, held, onLab, record.id, updateTrialClock, declaredSpec]);

  const pending = !onLab && spec !== null && held === null;
  return { handle, provided: pending ? PENDING_CLOCK : (handle ?? NO_CLOCK) };
}
