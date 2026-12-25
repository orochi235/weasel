import type { FeaturePreset, PresetBuild, SnapSource } from '@weasel-js/core';
import type { TargetFilter } from '../sources/targets';
import { alignmentSnapSource } from '../sources/alignment';
import { spacingSnapSource } from '../sources/spacing';
import { createDistanceReadoutContribution, type DistanceReadoutOptions } from './distanceReadout';

/** Options for `createSpacingHintsPreset`. */
export interface SpacingHintsOptions {
  /** Preset id. Default `'spacingHints'`. Given, its snap sources are `<id>.spacing` and `<id>.alignment` and its
   *  readout `<id>.readout`, so two presets can share a canvas; otherwise they keep their own ids. */
  id?: string;
  /** Snap a move so its gap to a neighbor equals one already between its
   *  siblings, and mark the equal gaps. Default true. */
  spacing?: boolean;
  /** Snap to the siblings' edges and centers too, and mark the line met.
   *  Default false. */
  align?: boolean;
  /** Snap distance in screen px. Default the canvas's reach. */
  reachPx?: number;
  /** Which nodes the snap sources take as siblings to line up or space against, and the readout measures to. */
  filter?: TargetFilter;
  /** The Alt-hover distance readout, configured, or `false` for none. Default
   *  on, with the preset's `color`; given an `id`, the preset names it
   *  `<id>.readout` unless this names it. */
  readout?: false | Omit<DistanceReadoutOptions, 'color'>;
  /** The color of the marks and the readout. */
  color?: string;
}

const sourceId = (preset: string | undefined, kind: string): { id?: string } =>
  (preset === undefined ? {} : { id: `${preset}.${kind}` });

/**
 * Spacing hints as one `<SceneCanvas features>` preset: snap sources for
 * equal spacing between siblings and, if asked, alignment to their edges
 * and centers, whose marks the canvas's snap readout draws; and holding Alt
 * over a shape measures its distance from the selection. One preset serves any
 * number of canvases: each builds a readout of its own (`build`).
 */
export function createSpacingHintsPreset(opts: SpacingHintsOptions = {}): FeaturePreset {
  const id = opts.id ?? 'spacingHints';
  const color = opts.color === undefined ? {} : { color: opts.color };
  const own = {
    ...color,
    ...(opts.filter === undefined ? {} : { filter: opts.filter }),
    ...(opts.reachPx === undefined ? {} : { reachPx: opts.reachPx }),
  };
  const snapSources: SnapSource[] = [
    ...((opts.spacing ?? true) ? [spacingSnapSource({ ...own, ...sourceId(opts.id, 'spacing') })] : []),
    ...((opts.align ?? false) ? [alignmentSnapSource({ ...own, ...sourceId(opts.id, 'alignment') })] : []),
  ];
  const readout = opts.readout;
  if (readout === false) return { id, snapSources };
  // The readout holds what one canvas shows, so each canvas the preset runs on builds its own.
  const build = (): PresetBuild => ({
    contributions: [createDistanceReadoutContribution({
      ...sourceId(opts.id, 'readout'), ...(opts.filter === undefined ? {} : { filter: opts.filter }), ...readout, ...color,
    })],
  });
  return { id, snapSources, build };
}
