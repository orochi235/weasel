import { type BadgeBase, type BadgeEffect, type BadgeInsets, type BadgeShape, badgeShapeComposition } from '@weasel-js/ui/components/Badge';
import { freshEffect } from '../effects';
import type { Params } from '../params';
import { type ComposeShape, composeConfig } from './composeConfig';

export interface LabPreset {
  name: string;
  base: BadgeBase;
  baseParams: Params;
  effects: { type: BadgeEffect; params: Params }[];
  /** The named shape's insets, for a preset that mirrors one; the base's own otherwise. */
  insets?: BadgeInsets;
}

/** The preset named for a composed Badge shape: the base, effects, and insets that shape composes, at its defaults. */
function shapePreset(shape: BadgeShape): LabPreset {
  const composed = badgeShapeComposition(shape);
  if (!composed) throw new Error(`The badge shape "${shape}" is not composed from a base, so no preset can mirror it`);
  return {
    name: shape,
    base: composed.base,
    baseParams: composed.baseParams,
    effects: composed.effects.map((effect) => ({ type: effect.type, params: { ...effect.params } })),
    insets: composed.insets,
  };
}

export const LAB_PRESETS: LabPreset[] = [
  {
    name: 'pill',
    base: 'rounded-rect',
    baseParams: { erosion: 1 },
    effects: [],
  },
  {
    name: 'chamfer',
    base: 'chamfered-rect',
    baseParams: { chamfer: 8 },
    effects: [],
  },
  {
    name: 'spiky',
    base: 'rounded-rect',
    baseParams: { erosion: 0.35 },
    effects: [{ type: 'spikes', params: { count: 36, length: 10, baseWidth: 3, vertScale: 1, horzScale: 1, diagonalScale: 1, irregularity: 0, cornerCompensation: 1 } }],
  },
  shapePreset('cloud'),
  {
    name: 'bitten',
    base: 'rounded-rect',
    baseParams: { erosion: 0.5 },
    effects: [{ type: 'bites', params: { biteRadius: 3, biteSpacing: 8, irregularity: 0 } }],
  },
  shapePreset('scalloped'),
  {
    name: 'sun',
    base: 'rounded-rect',
    baseParams: { erosion: 1 },
    effects: [{ type: 'spikes', params: { count: 16, length: 14, baseWidth: 5, vertScale: 1, horzScale: 1, diagonalScale: 1, irregularity: 0, cornerCompensation: 0 } }],
  },
  {
    name: 'rough',
    base: 'rounded-rect',
    baseParams: { erosion: 0.4 },
    effects: [
      { type: 'bites', params: { biteRadius: 2, biteSpacing: 6, irregularity: 0.6 } },
      { type: 'spikes', params: { count: 22, length: 4, baseWidth: 2, vertScale: 1, horzScale: 1, diagonalScale: 1, irregularity: 0.5, cornerCompensation: 1 } },
    ],
  },
  shapePreset('plaque'),
  shapePreset('postage'),
  shapePreset('hexagon'),
  shapePreset('house'),
  {
    name: 'sunlit',
    base: 'rounded-rect',
    baseParams: { erosion: 0.5 },
    effects: [
      { type: 'sunbeams', params: { count: 3, width: 18, gap: 8, angle: 28, opacity: 0.25, gradientAngle: 90, gradientStart: 0.1, gradientEnd: 0.9 } },
    ],
  },
  {
    name: 'lemon',
    base: 'rounded-rect',
    baseParams: { erosion: 0.4, pinch: 0.6 },
    effects: [],
  },
  {
    name: 'arrow →',
    base: 'polygon',
    baseParams: { vertices: [[0, 0], [85, 0], [100, 50], [85, 100], [0, 100]] },
    effects: [],
  },
  {
    name: 'arrow ←',
    base: 'polygon',
    baseParams: { vertices: [[15, 0], [100, 0], [100, 100], [15, 100], [0, 50]] },
    effects: [],
  },
  {
    name: 'chevron banner',
    base: 'polygon',
    baseParams: { vertices: [[15, 0], [85, 0], [100, 50], [85, 100], [15, 100], [0, 50]] },
    effects: [],
  },
  {
    name: '> sign >',
    base: 'polygon',
    baseParams: { vertices: [[0, 0], [85, 0], [100, 50], [85, 100], [0, 100], [15, 50]] },
    effects: [],
  },
  shapePreset('quatrefoil'),
  {
    name: 'embossed',
    base: 'rounded-rect',
    baseParams: { erosion: 0.4 },
    effects: [
      { type: 'bevel2', params: { bevelWidth: 6, lightFrom: 315 } },
    ],
  },
];

/** A preset as the lab's shape: its base's params over that base's defaults, every other base at its own. */
export function presetShape(preset: LabPreset): ComposeShape {
  const { params } = composeConfig.defaults().shape;
  return {
    base: preset.base,
    params: { ...params, [preset.base]: { ...params[preset.base], ...preset.baseParams } },
    effects: preset.effects.map((e, i) => freshEffect(i + 1, e.type, e.params)),
    insets: preset.insets ?? null,
  };
}
