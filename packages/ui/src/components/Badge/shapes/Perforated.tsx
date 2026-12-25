import type { ShapeComposeSpec, ShapeModule } from '../types';
import { withDefaults } from './params';

/** What `shapeParams` takes on a `perforated` badge. */
export interface BadgePerforatedShapeParams {
  /** Hole radius in CSS px. */
  holeRadius?: number;
  /** Spacing between hole centers along the edge, in CSS px; never less than a hole's diameter. */
  holePitch?: number;
}

const DEFAULTS: Required<BadgePerforatedShapeParams> = { holeRadius: 3.5, holePitch: 11 };

/** A square-cornered rectangle with the `perforations` effect punched round its edge. */
const Perforated: ShapeModule<BadgePerforatedShapeParams> = {
  compose: (params): ShapeComposeSpec => {
    const cfg = withDefaults(DEFAULTS, params);
    return {
      base: 'rounded-rect',
      baseParams: { erosion: 0 },
      effects: [{ type: 'perforations', params: { holeRadius: cfg.holeRadius, holeSpacing: cfg.holePitch } }],
    };
  },
  insets: { top: 2, right: 4, bottom: 2, left: 4 },
  stretches: true,
  defaults: DEFAULTS,
};

export default Perforated;
