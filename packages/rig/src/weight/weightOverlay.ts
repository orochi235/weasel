import { ellipsePath, worldCoords, lerp } from '@weasel-js/geom';
import { jointShares } from '@weasel-js/animator';
import type { DrawCommand } from '@weasel-js/renderer';
import { CHROME_COLORS, chromeColorFrom, type RenderLayer } from '@weasel-js/core';
import { viewToTransform } from '@weasel-js/core';
import { worldToScreen } from '@weasel-js/core';
import type { WeighedPath } from './weightActions';

/** A weighed point's dot radius in screen px, where `targets.weightPointRadiusPx` sets none. */
export const POINT_RADIUS_PX = 3.5;
/** No weight, and all of it. */
const COLD = [0x1f, 0x6f, 0x8b];
const HOT = [0xff, 0x8a, 0x3d];

const mix = (w: number): string => {
  const c = COLD.map((v, k) => Math.round(lerp(v, HOT[k], w)));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
};

/**
 * A screen-space layer drawing a dot on every point of every path under a rig, anchors and
 * curve handles alike, colored by how much the active joint weighs it. With no joint active
 * the dots are gray.
 */
export function createWeightOverlay(source: {
  id: string;
  paths(): readonly WeighedPath[];
  active(): string | null;
  subscribe(fn: () => void): () => void;
  /** Point dot radius in screen px, read each frame. Default `POINT_RADIUS_PX`. */
  pointRadiusPx?: () => number | undefined;
}): RenderLayer<unknown> {
  return {
    id: source.id,
    label: 'Weights',
    space: 'screen',
    subscribe: source.subscribe,
    draw: (data, view) => {
      const rim = chromeColorFrom(data, CHROME_COLORS.pointRim);
      const idle = chromeColorFrom(data, CHROME_COLORS.pointIdle);
      const t = viewToTransform(view);
      const active = source.active();
      const r = source.pointRadiusPx?.() ?? POINT_RADIUS_PX;
      const out: DrawCommand[] = [];
      for (const { path, skin } of source.paths()) {
        const shares = active === null ? null : jointShares(skin, active, path.coords.length >> 1);
        const at = worldCoords(path);
        for (let i = 0; 2 * i + 1 < at.length; i++) {
          const [x, y] = worldToScreen(at[2 * i], at[2 * i + 1], t);
          out.push({
            kind: 'path',
            path: ellipsePath({ x: x - r, y: y - r, width: 2 * r, height: 2 * r }),
            fill: { paint: { kind: 'solid', color: shares === null ? idle : mix(shares[i]) } },
            stroke: { paint: { color: rim }, width: 1 },
          });
        }
      }
      return out;
    },
  };
}
