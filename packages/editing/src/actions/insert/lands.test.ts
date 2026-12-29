import { describe, expect, it } from 'vitest';
import { AUTO_POSE_DESCRIPTOR, createScene, OUTPUT_GRID_KEY, RIGID_POSE_COMPOSITION } from '@weasel-js/core/engine';
import { PAGE_AForTests as PAGE_A, pagedSceneForTests as pagedScene } from '@weasel-js/core/test-seams';
import type { PoseDescriptor, RectPose, Scene } from '@weasel-js/core/engine';
import { insertLanding } from './lands';

type Data = { width: number; height: number };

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
const dep = { peek: () => ({ kind: 'mark', parent: null, layer: 'main', data: { width: 13, height: 27 }, pose: { ...bounds } }) };

describe('insertLanding', () => {
  it('lands where a rule that quantizes only data commits the node', () => {
    const lands = insertLanding(dataScene(), dep, bounds, { kind: 'rect' }, undefined, dataDescriptor);
    expect(lands).toEqual({ x: 0, y: 0, width: 20, height: 30 });
  });

  it('shows nothing when the descriptor cannot see the change', () => {
    expect(insertLanding(dataScene(), dep, bounds, { kind: 'rect' })).toBeUndefined();
  });

  it("lands where a factory's own offset and the grid put the node, not the drag box moved by the grid's step", () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      doc: { [OUTPUT_GRID_KEY]: { pitch: 10, origin: { x: 0, y: 0 } } },
      quantize: { stored: ({ pose: p }) => ({ pose: { ...p, x: Math.floor(p.x / 10) * 10 } }) },
    }) as unknown as Scene<unknown, string, unknown>;
    const box = { x: 13, y: 0, width: 10, height: 10 };
    const offset = { peek: () => ({ kind: 'mark', parent: null, layer: 'main', data: {}, pose: { ...box, x: 33 } }) };
    expect(insertLanding(scene, offset, box, { kind: 'rect' })).toEqual({ x: 30, y: 0, width: 10, height: 10 });
  });

  it('measures the node by the descriptor its kind picks', () => {
    const byKind: PoseDescriptor<unknown> = {
      ...AUTO_POSE_DESCRIPTOR,
      forNode: (node) => ((node as { kind?: string }).kind === 'mark' ? dataDescriptor.forNode!(node) : AUTO_POSE_DESCRIPTOR),
    };
    expect(insertLanding(dataScene(), dep, bounds, { kind: 'rect' }, undefined, byKind)).toEqual({ x: 0, y: 0, width: 20, height: 30 });
  });

  it('shows where a page with the pasteboard off moves the node, with no grid', () => {
    const { scene } = pagedScene();
    const box = { x: -40, y: 10, width: 20, height: 10 };
    // The dep would store the node shifted onto the page, as keepOnPage does.
    const onto = { peek: () => ({ kind: 'mark', parent: PAGE_A as string, layer: 'ink', data: {}, pose: { ...box, x: -19 } }) };
    expect(insertLanding(scene as never, onto, box, { kind: 'rect' })).toEqual({ x: -19, y: 10, width: 20, height: 10 });
  });

  it('reports a landing in the gesture plane', () => {
    const layer = { scale: { x: 2, y: 2 }, offset: { x: 10, y: -4 } };
    const result = insertLanding(dataScene(), dep, bounds, { kind: 'rect' }, undefined, dataDescriptor, () => layer);
    expect(result).toEqual({ x: -5, y: 2, width: 10, height: 15 });
  });

  it("takes the stored pose to world through the parent as it is shown, a live override included", () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      composition: RIGID_POSE_COMPOSITION as never,
      doc: { [OUTPUT_GRID_KEY]: { pitch: 1, origin: { x: 0, y: 0 } } },
      quantize: { stored: ({ pose: p }) => ({ pose: { ...p, x: Math.round(p.x) } }) },
    }) as unknown as Scene<unknown, string, unknown>;
    const g = scene.add({ kind: 'group', layer: 'main', pose: { x: 100, y: 0, width: 50, height: 50 }, data: {} } as never);
    const hold = scene.overrides.hold();
    hold.set([[g, { x: 200, y: 0, width: 50, height: 50 }]]);
    const peekAt = { peek: () => ({ kind: 'mark', parent: g as string, layer: 'main', data: {}, pose: { x: 0.4, y: 0, width: 5, height: 5 } }) };
    const lands = insertLanding(scene, peekAt, { x: 200.4, y: 0, width: 5, height: 5 }, { kind: 'rect' });
    hold.drop();
    expect(lands?.x).toBe(200);
  });
});
