/**
 * The params this package's actions read, merged into routing's
 * `ActionParamSchema` so `<SceneCanvas tune>` types them.
 */
import type { ImmediateParams } from '@weasel-js/routing';

declare module '@weasel-js/routing' {
  interface ActionParamSchema {
    measure: { angleStep?: number };
    'measure.pickAt': Pick<ImmediateParams, 'press'>;
    'measure.pick': Pick<ImmediateParams, 'affordance'>;
    /** The angle step, in radians, Shift holds a dragged end to, ahead of `Measurements.angleStep`. */
    'measure.drag': { angleStep?: number };
    /** The measurement to delete, hidden or not, in place of the current one. */
    'measure.delete': { id?: string };
  }
}
