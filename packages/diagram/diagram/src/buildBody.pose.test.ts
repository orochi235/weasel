import { RIGID_POSE_COMPOSITION, localizeWorldPoses, type RectPose } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import type { BodySpec, MeasureRowText } from './body';
import { buildBody } from './buildBody';
import type { DiagramNode } from './types';

const measure: MeasureRowText = (text) => ({ width: text.length * 10, height: 20 });
const SPEC: BodySpec = {
  outline: 'rect',
  portLabels: { n: 'top', e: 'out' },
  rows: [
    { kind: 'header', text: 'Title', aside: 'v2' },
    { kind: 'label', text: 'below' },
    { kind: 'slot', height: 20, width: 30 },
    { kind: 'ports', left: [{ id: 'in', label: 'in' }], right: [{ id: 'o', label: 'o' }] },
  ],
};

/** `SPEC` built at `pose` and stored as a scene stores it: each leaf in the body's frame. */
function stored(pose: RectPose) {
  let trait: DiagramNode | undefined;
  const { specs } = buildBody<{ text: string }, 'main', RectPose>(SPEC, pose, {
    id: 'b', layer: 'main', measure,
    body: (t) => { trait = t; return { text: 'body' }; },
    row: (text, box) => ({ text: text || box.row.kind }),
    aside: (text) => ({ text }),
    portLabel: (text) => ({ text }),
  });
  return { trait, leaves: localizeWorldPoses(specs, RIGID_POSE_COMPOSITION).slice(1) };
}

describe('buildBody at a pose that is not upright', () => {
  const box = { x: 40, y: 10, width: 200, height: 160 };

  it.each([
    ['turned', { ...box, rotation: Math.PI / 2 }],
    ['mirrored', { ...box, transform: [-1, 0, 0, 1] }],
    ['turned and mirrored', { ...box, rotation: 0.4, transform: [1, 0, 0, -1] }],
  ] as [string, RectPose][])('stores the leaves of a %s body where the upright one has them', (_how, pose) => {
    const upright = stored(box);
    const built = stored(pose);
    expect(built.trait).toEqual(upright.trait);
    expect(built.leaves.map((s) => s.data.text)).toEqual(upright.leaves.map((s) => s.data.text));
    for (const [i, { pose: at }] of built.leaves.entries()) {
      const want = upright.leaves[i]!.pose;
      for (const key of ['x', 'y', 'width', 'height'] as const) expect(at[key]).toBeCloseTo(want[key]);
      expect(at.rotation ?? 0).toBeCloseTo(0);
      expect(at.transform).toBeUndefined();
    }
  });
});
