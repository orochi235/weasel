import type { ColorOverrideRegistry } from './colorRegistry';
import type { TrimOverrideRegistry } from './trimRegistry';
import type { Animator } from './types';

/** Cancels everything `animator` runs and clears its override registries, which are cleared
 *  though a cancel throws; the throw goes on after. */
export function tearDown(
  animator: Pick<Animator, 'cancelAll'>, colors: Pick<ColorOverrideRegistry, 'clearAll'>, trims: Pick<TrimOverrideRegistry, 'clearAll'>,
): void {
  try {
    animator.cancelAll();
  } finally {
    try {
      colors.clearAll();
    } finally {
      trims.clearAll();
    }
  }
}
