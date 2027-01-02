/**
 * The render walk under a composing strategy. Every assertion here would pass
 * against the un-composed walk if the fixture used an identity composition —
 * see `frameFixture.ts` for why that matters.
 */
import { describe, expect, it } from 'vitest';
import { sceneToAdapter } from '../sceneAdapter/sceneAdapter';
import { buildSceneTree } from './buildSceneTree';
import { composeWorldPose } from 'core/scene/posing/composeFrame';
import { definesFrame } from 'core/scene/posing/effectivePose';
import { adapterPickSource } from '../picking/adapterPickSource';
import {
  FRAME_FIXTURE_IDS,
  FRAME_FIXTURE_LOCAL,
  FRAME_FIXTURE_WORLD,
  expectSamePose,
  makeFrameFixture,
  type FrameFixtureData,
  type FrameFixtureLayer,
} from 'core/scene/posing/frameFixture';
import {
  IDENTITY_POSE_COMPOSITION,
  RIGID_POSE_COMPOSITION,
  RECT_POSE_COMPOSITION,
  type PoseComposition,
} from 'core/scene/posing/composePose';
import type { RectPose, Node } from 'core/scene/types';
import type { View } from 'core/viewport/view';
import type { DrawCommand } from '@weasel-js/renderer';

const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const UNCOMPOSED = IDENTITY_POSE_COMPOSITION as PoseComposition<RectPose>;

/** Run the walk and record the pose each node's painter was handed. */
function posesSeenByPainter(composition: PoseComposition<RectPose>): Map<string, RectPose> {
  const scene = makeFrameFixture(composition);
  const adapter = sceneToAdapter<FrameFixtureData, FrameFixtureLayer, RectPose>(scene);
  const seen = new Map<string, RectPose>();
  const drawOne = (node: Node<FrameFixtureData, FrameFixtureLayer, RectPose>, pose: RectPose): DrawCommand[] => {
    seen.set(node.id, pose);
    return [];
  };
  buildSceneTree(
    adapter as unknown as Parameters<typeof buildSceneTree>[0],
    drawOne as unknown as Parameters<typeof buildSceneTree>[1],
    VIEW,
  );
  return seen;
}

describe('buildSceneTree composes the parent frame', () => {
  it('hands the painter world poses under a rigid strategy', () => {
    const seen = posesSeenByPainter(RIGID_POSE_COMPOSITION);
    expectSamePose(seen.get(FRAME_FIXTURE_IDS.upright)!, FRAME_FIXTURE_WORLD.a);
    expectSamePose(seen.get(FRAME_FIXTURE_IDS.turned)!, FRAME_FIXTURE_WORLD.b);
  });

  it('is the local pose when no strategy is configured', () => {
    const seen = posesSeenByPainter(UNCOMPOSED);
    expectSamePose(seen.get(FRAME_FIXTURE_IDS.upright)!, FRAME_FIXTURE_LOCAL.a);
    expectSamePose(seen.get(FRAME_FIXTURE_IDS.turned)!, FRAME_FIXTURE_LOCAL.b);
  });

  it('leaves the container itself alone — a root has no frame above it', () => {
    const seen = posesSeenByPainter(RIGID_POSE_COMPOSITION);
    expectSamePose(seen.get(FRAME_FIXTURE_IDS.group)!, {
      x: 0, y: 0, width: 100, height: 100, rotation: Math.PI / 2,
    });
  });

  it('a translation-only strategy moves children but does not turn them', () => {
    const scene = makeFrameFixture(RECT_POSE_COMPOSITION);
    const adapter = sceneToAdapter<FrameFixtureData, FrameFixtureLayer, RectPose>(scene);
    const seen = new Map<string, RectPose>();
    buildSceneTree(
      adapter as unknown as Parameters<typeof buildSceneTree>[0],
      ((n: { id: string }, p: RectPose) => { seen.set(n.id, p); return []; }) as unknown as Parameters<typeof buildSceneTree>[1],
      VIEW,
    );
    // Group sits at (0,0), so translation-only leaves the child where it was
    // and never adds the group's quarter turn.
    expectSamePose(seen.get(FRAME_FIXTURE_IDS.upright)!, FRAME_FIXTURE_LOCAL.a);
  });
});

describe('the two world-pose resolvers agree', () => {
  it('getWorldPose matches what the walk hands the painter', () => {
    const scene = makeFrameFixture();
    const adapter = sceneToAdapter<FrameFixtureData, FrameFixtureLayer, RectPose>(scene);
    const seen = posesSeenByPainter(RIGID_POSE_COMPOSITION);
    for (const id of Object.values(FRAME_FIXTURE_IDS)) {
      expectSamePose(adapter.getWorldPose(id), seen.get(id)!);
    }
  });

  it('getWorldPose is getPose when nothing composes', () => {
    const scene = makeFrameFixture(UNCOMPOSED);
    const adapter = sceneToAdapter<FrameFixtureData, FrameFixtureLayer, RectPose>(scene);
    for (const id of Object.values(FRAME_FIXTURE_IDS)) {
      expect(adapter.getWorldPose(id)).toEqual(adapter.getPose(id));
    }
  });
});

describe('a container move writes one pose', () => {
  const MOVED: RectPose = { x: 7, y: 0, width: 100, height: 100, rotation: Math.PI / 2 };

  it('leaves the stored child poses alone under a frame, which moves them by itself', () => {
    const scene = makeFrameFixture();
    const adapter = sceneToAdapter<FrameFixtureData, FrameFixtureLayer, RectPose>(scene);
    adapter.setPose(FRAME_FIXTURE_IDS.group, MOVED);
    expectSamePose(scene.get(FRAME_FIXTURE_IDS.upright)!.pose, FRAME_FIXTURE_LOCAL.a);
    expectSamePose(scene.get(FRAME_FIXTURE_IDS.turned)!.pose, FRAME_FIXTURE_LOCAL.b);
    expectSamePose(adapter.getWorldPose(FRAME_FIXTURE_IDS.upright), {
      ...FRAME_FIXTURE_WORLD.a, x: FRAME_FIXTURE_WORLD.a.x + 7,
    });
  });

  it('leaves the stored child poses where they are when nothing composes', () => {
    const scene = makeFrameFixture(UNCOMPOSED);
    const adapter = sceneToAdapter<FrameFixtureData, FrameFixtureLayer, RectPose>(scene);
    adapter.setPose(FRAME_FIXTURE_IDS.group, MOVED);
    expectSamePose(scene.get(FRAME_FIXTURE_IDS.upright)!.pose, FRAME_FIXTURE_LOCAL.a);
    expectSamePose(scene.get(FRAME_FIXTURE_IDS.turned)!.pose, FRAME_FIXTURE_LOCAL.b);
  });
});

describe('the clipboard captures a framed root in world coordinates', () => {
  it('a copied child does not jump by its old parent frame', () => {
    const scene = makeFrameFixture();
    const adapter = sceneToAdapter<FrameFixtureData, FrameFixtureLayer, RectPose>(scene);
    const snap = adapter.snapshotSelection([FRAME_FIXTURE_IDS.upright]);
    const item = (snap.items as { id: string; pose: RectPose }[])[0];
    // Pasting re-roots it, so the captured pose has to be where it was drawn.
    expectSamePose(item.pose, FRAME_FIXTURE_WORLD.a);
  });

  it('keeps the stored pose when nothing composes', () => {
    const scene = makeFrameFixture(UNCOMPOSED);
    const adapter = sceneToAdapter<FrameFixtureData, FrameFixtureLayer, RectPose>(scene);
    const snap = adapter.snapshotSelection([FRAME_FIXTURE_IDS.upright]);
    const item = (snap.items as { id: string; pose: RectPose }[])[0];
    expectSamePose(item.pose, FRAME_FIXTURE_LOCAL.a);
  });
});

type FramePose = number | null;
interface FrameNode {
  id: string;
  kind: string;
  layer: string;
  parent: string | null;
  pose: FramePose;
  dependsOn?: 'children';
  derivePose?: () => number;
}

function compareFrameWalks(nodes: readonly FrameNode[]): Map<string, FramePose> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const compose = (parent: FramePose, child: FramePose): FramePose => parent === null ? 2 * (child ?? 0) : parent + (child ?? 0);
  const adapter = {
    getLayers: () => [{ id: 'main', visible: true }],
    getNode: (id: string) => byId.get(id),
    getPose: (id: string) => byId.get(id)!.pose,
    getParent: (id: string) => byId.get(id)!.parent,
    getChildren: (id: string | null) => nodes.filter((node) => node.parent === id).map((node) => node.id),
    composePose: compose,
    childFrame: (_id: string, world: FramePose, child?: string) => child === 'b' ? 10 : child?.endsWith('3') ? (world ?? 0) - 7 : world,
    definesFrame: (id: string) => definesFrame(byId.get(id)! as never),
  };
  const painted = new Map<string, FramePose>();
  buildSceneTree(adapter, (node, pose) => { painted.set(node.id, pose); return []; }, VIEW);
  const source = adapterPickSource(adapter);
  const picked = new Map(source.order().map((node) => [node.id, node.pose]));
  for (const node of nodes) {
    const world = composeWorldPose(adapter, node.id, compose);
    expect(painted.get(node.id), node.id).toBe(world);
    expect(picked.get(node.id), node.id).toBe(world);
  }
  return painted;
}

it('agrees with the pose fold and picks for child-specific frames and null poses', () => {
  const painted = compareFrameWalks([
    { id: 'root', kind: 'group', layer: 'main', parent: null, pose: null },
    { id: 'envelope', kind: 'group', layer: 'main', parent: 'root', pose: 1, dependsOn: 'children', derivePose: () => 1 },
    { id: 'a', kind: 'mark', layer: 'main', parent: 'envelope', pose: 5 },
    { id: 'b', kind: 'mark', layer: 'main', parent: 'envelope', pose: 5 },
    { id: 'c', kind: 'mark', layer: 'main', parent: 'root', pose: 5 },
  ]);
  expect(painted.get('b')).toBe(15);
  expect(painted.get('c')).toBe(10);
});

it('matches the pose fold across generated trees with frames and envelopes', () => {
  let seed = 31;
  const next = (count: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 8) % count;
  };
  for (let sample = 0; sample < 12; sample++) {
    const nodes = Array.from({ length: 40 }, (_, i): FrameNode => ({
      id: String(i), layer: 'main', kind: 'group',
      parent: i === 0 || next(7) === 0 ? null : String(next(i)),
      pose: next(5) === 0 ? null : next(21) - 10,
      ...(next(3) === 0 ? { dependsOn: 'children', derivePose: () => 1 } : {}),
    }));
    compareFrameWalks(nodes);
  }
});
