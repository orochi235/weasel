import type { ColorOverrideRegistry } from './colorRegistry';
import { each } from './engine/table';
import type { TrimOverrideRegistry } from './trimRegistry';

export const quietRegistry = Symbol('quietRegistry');
export const teardownRegistry = Symbol('teardownRegistry');

/** Cancels motion and clears overrides, including work started by cleanup callbacks. */
export function tearDown(
  cancel: () => void, colors: ColorOverrideRegistry, trims: TrimOverrideRegistry,
  finalPass: (finish: () => void) => void,
): void {
  each([
    cancel,
    () => colors[teardownRegistry](true),
    () => trims[teardownRegistry](true),
    () => finalPass(() => colors[quietRegistry](() => trims[quietRegistry](() => each([
      cancel,
      () => colors[teardownRegistry](false),
      () => trims[teardownRegistry](false),
    ], (step) => step())))),
  ], (step) => step());
}
