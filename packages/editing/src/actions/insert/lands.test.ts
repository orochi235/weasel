import { describe, expect, it } from 'vitest';
import { AUTO_POSE_DESCRIPTOR, createScene, OUTPUT_GRID_KEY } from '@weasel-js/core/engine';
import type { PoseDescriptor, RectPose, Scene } from '@weasel-js/core/engine';
import { insertLanding } from './lands';

type Data = { width: number; height: number };
const IDENTITY: RectPose = { x: 0, y: 0, width: 1, height: 1 };

/** A scene whose quantize rule snaps a node's size, held in its data, up to a whole 10. */
function dataScene(): Scene<unknown, string, unknown> {
  return createScene<Data, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    doc: { [OUTPUT_GRID_KEY]: { pitch: 10, origin: { x: 0, y: 0 } } },
    quantize: {
      stored: ({ data }) => ({ data: { width: Math.ceil(data.width / 10) * 10, height: Math.ceil(data.height / 10) * 10 } }),
    },
  }) as unknown as Scene<unknown, string, unknown>;
}

/** Measures a node by the size its data holds. */
const dataDescriptor: PoseDescriptor<unknown> = {
  ...AUTO_POSE_DESCRIPTOR,
  forNode: (node) => ({
    ...AUTO_POSE_DESCRIPTOR,
    getBounds: () => ({ x: 0, y: 0, ...((node as { data: Data }).data) }),
  }),
};

const bounds = { x: 0, y: 0, width: 13, height: 27 };
const dep = { peek: () => ({ data: { width: 13, height: 27 }, pose: IDENTITY }) };

describe('insertLanding', () => {
  it('lands where a rule that quantizes only data commits the node', () => {
    const lands = insertLanding(dataScene(), dep, bounds, { kind: 'rect' }, undefined, null, dataDescriptor);
    expect(lands).toEqual({ x: 0, y: 0, width: 20, height: 30 });
  });

  it('shows nothing when the descriptor cannot see the change', () => {
    expect(insertLanding(dataScene(), dep, bounds, { kind: 'rect' })).toBeUndefined();
  });
});
