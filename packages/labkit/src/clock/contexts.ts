import type { ClockHandle, ClockRegistry } from '@weasel-js/clock';
import { createContext, type MutableRefObject } from 'react';

/** The registry a lab keeps its clocks in. */
export const ClockRegistryContext = createContext<ClockRegistry | null>(null);

/** Stands in a trial's {@link TrialClockContext} while the clock it declares
 *  is not made yet, so it resolves to none rather than to another trial's. */
export const PENDING_CLOCK: unique symbol = Symbol('pending trial clock');

/** Stands in the {@link TrialClockContext} of a trial that declares no clock,
 *  so it resolves to none rather than to the lab's or the focused trial's. */
export const NO_CLOCK: unique symbol = Symbol('trial without a clock');

/** The clock of the trial a component renders inside, when it has one; null outside every trial. */
export const TrialClockContext = createContext<
  ClockHandle | typeof PENDING_CLOCK | typeof NO_CLOCK | null
>(null);

/** Where the trial around a component keeps its outermost element, which the
 *  trial's clock registers as the element showing it. */
export const TrialRootContext = createContext<MutableRefObject<HTMLElement | null> | null>(null);

/** The clock a `<HeldClock>` stands paused for what renders inside it, which a host's own playhead hook
 *  (forge's `usePlayhead`) reads ahead of the clock it would otherwise. */
export const HeldClockContext = createContext<ClockHandle | null>(null);
