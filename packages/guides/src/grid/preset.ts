import type { FeaturePreset } from '@weasel-js/core';
import type { Point } from '@weasel-js/geom';
import { gridSnapSource, type GridSnapSourceOptions } from '../sources/grid';
import { createGridLayer, type GridLayerOptions } from './layer';

/** Options for `createGridPreset`: the grid's, and how it snaps. */
export interface GridPresetOptions extends GridLayerOptions {
  /** Preset id. Default `'grid'`. */
  id?: string;
  /** Snap gestures to the grid's lines, on its `spacing`, `unitSystem`,
   *  `scopes`, and `origin`; `gridOf` gives containers their own (pair it
   *  with `regions` from `sceneGridRegions` with the same `gridOf`, so what is
   *  drawn is what snaps). `origin` here stands in for the grid's own when
   *  that is absent. `false` draws the grid without snapping to it. Default on. */
  snap?: false | (Pick<GridSnapSourceOptions, 'gridOf'> & { origin?: Point });
}

/**
 * A grid as one `<SceneCanvas features>` preset: the lattice drawn in the
 * grid slot, and the snap source that pulls gestures onto it. Both run from
 * one `origin`, world `(0, 0)` by default, wherever `bounds` starts.
 */
export function createGridPreset(opts: GridPresetOptions): FeaturePreset {
  const { id = 'grid', snap = {}, ...layer } = opts;
  const { spacing, unitSystem, scopes } = layer;
  const origin = layer.origin ?? (snap === false ? undefined : snap.origin) ?? { x: 0, y: 0 };
  return {
    id,
    layers: { grid: { layer: createGridLayer({ ...layer, origin }) } },
    snapSources: snap === false ? [] : [gridSnapSource({
      id,
      spacing,
      ...(unitSystem === undefined ? {} : { unitSystem }),
      ...(scopes === undefined ? {} : { scopes }),
      ...snap,
      origin,
    })],
  };
}
