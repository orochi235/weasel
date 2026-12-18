import { ellipsePath, linePath } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { CHROME_COLORS, chromeColorFrom, type ChromeColorRole, type RenderLayer } from '@weasel-js/core';
import { viewToTransform } from '@weasel-js/core';
import { worldToScreen } from '@weasel-js/core';
import { jointPositions } from '@weasel-js/animator';
import type { Skeleton } from '@weasel-js/animator';

/** The theme role bones and joints are drawn in. */
export const BONE_COLOR: ChromeColorRole = { token: '--wzl-canvas-bone', fallback: '#4f9cf7' };
/** A joint dot's radius in screen px, where `targets.boneJointRadiusPx` sets none. */
export const JOINT_RADIUS_PX = 4.5;

const dot = (x: number, y: number, r: number) => ellipsePath({ x: x - r, y: y - r, width: 2 * r, height: 2 * r });

/**
 * A screen-space layer drawing a skeleton as bones and joints at a constant size: a line from
 * each joint to its parent, a ring on each joint, and the active joint filled.
 */
export function createBoneOverlay(source: {
  id: string;
  /** The skeleton to draw, in the scene's space, or `null` for none. */
  skeleton(): Skeleton | null;
  active(): string | null;
  subscribe(fn: () => void): () => void;
  /** Joint dot radius in screen px, read each frame. Default `JOINT_RADIUS_PX`. */
  jointRadiusPx?: () => number | undefined;
}): RenderLayer<unknown> {
  return {
    id: source.id,
    label: 'Bones',
    space: 'screen',
    subscribe: source.subscribe,
    draw: (data, view) => {
      const skeleton = source.skeleton();
      if (!skeleton || skeleton.joints.length === 0) return [];
      const bone = chromeColorFrom(data, BONE_COLOR);
      const face = chromeColorFrom(data, CHROME_COLORS.anchorFill);
      const t = viewToTransform(view);
      const at = new Map<string, { x: number; y: number }>();
      for (const [name, p] of jointPositions(skeleton)) {
        const [x, y] = worldToScreen(p.x, p.y, t);
        at.set(name, { x, y });
      }
      const out: DrawCommand[] = [];
      for (const joint of skeleton.joints) {
        if (joint.parent == null) continue;
        out.push({
          kind: 'path',
          path: linePath(at.get(joint.parent)!, at.get(joint.name)!),
          stroke: { paint: { color: bone }, width: 2 },
        });
      }
      const active = source.active();
      const r = source.jointRadiusPx?.() ?? JOINT_RADIUS_PX;
      for (const [name, p] of at) {
        out.push({
          kind: 'path',
          path: dot(p.x, p.y, r),
          fill: { paint: { kind: 'solid', color: name === active ? bone : face } },
          stroke: { paint: { color: bone }, width: 1.5 },
        });
      }
      return out;
    },
  };
}
