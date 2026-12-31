/**
 * The gates every hit-test walk shares, and the agreement between the walks
 * that used to implement them separately.
 *
 * The four walks drifted three times without a failing test because nothing
 * asserted they answered alike. The agreement block at the bottom is that
 * missing test; it is the reason the collapse is worth keeping.
 */
import { describe, it, expect } from 'vitest';
import { createScene, loadScene } from 'core/scene/scene';
import { asNodeId } from 'core/scene/types';
import { documentOf } from 'core/scene/saving/documentOf';
import { pickWalk, scenePickSource, type ScenePickSourceOptions } from './pickWalk';
import { hitTestRect } from '../deps/hitTestArea';
import { sceneToAdapter } from '../sceneAdapter/sceneAdapter';
import type { RectPose } from 'core/scene/posing/composePose';
import type { Path } from '@weasel-js/geom';

function rectScene() {
  const scene = createScene<{ kind: string }, 'main' | 'top', RectPose>({
    systemLayers: [{ id: 'main' }, { id: 'top' }],
  });
  scene.add({
    kind: 'mark', layer: 'main', id: asNodeId('a'),
    pose: { x: 0, y: 0, width: 40, height: 40 }, data: { kind: 'rect' },
  });
  scene.add({
    kind: 'mark', layer: 'main', id: asNodeId('b'),
    pose: { x: 20, y: 20, width: 40, height: 40 }, data: { kind: 'rect' },
  });
  return scene;
}

/** Point query over a rect scene, the way the two point walks phrase it. */
function pickAt(
  scene: ReturnType<typeof rectScene>,
  x: number,
  y: number,
  opts: ScenePickSourceOptions<RectPose> = {},
): string[] {
  return pickWalk<RectPose>(scenePickSource(scene, opts), {
    hits: (_n, p) => x >= p.x && x <= p.x + p.width && y >= p.y && y <= p.y + p.height,
    clipAdmits: () => true,
  });
}

describe('pickWalk — alpha', () => {
  it('does not pick a node the view paints at alpha 0', () => {
    const scene = rectScene();
    expect(pickAt(scene, 5, 5)).toEqual(['a']);

    scene.overrides.set(asNodeId('a'), { alpha: 0 });
    scene.overrides.commit();
    expect(pickAt(scene, 5, 5)).toEqual([]);
  });

  it('still picks a node mid-fade — the floor is zero, not a threshold', () => {
    const scene = rectScene();
    scene.overrides.set(asNodeId('a'), { alpha: 0.01 });
    scene.overrides.commit();
    expect(pickAt(scene, 5, 5)).toEqual(['a']);
  });

  it("reads the view's alphaFor, not just the override", () => {
    const scene = rectScene();
    // Scoping-dim to nothing in this view only.
    expect(pickAt(scene, 5, 5, { alphaOf: (id) => (id === 'a' ? 0 : 1) })).toEqual([]);
    // A second view over the same scene is unaffected.
    expect(pickAt(scene, 5, 5)).toEqual(['a']);
  });
});

describe('pickWalk — pickable', () => {
  it('skips a node marked unpickable, leaving what is behind it', () => {
    const scene = rectScene();
    // A label sitting inside a box: overlapping, above it, and not the thing
    // the user means to grab.
    scene.add({
      kind: 'mark', layer: 'main', id: asNodeId('label'), pickable: false,
      pose: { x: 4, y: 4, width: 30, height: 10 }, data: { kind: 'rect' },
    });
    expect(pickAt(scene, 8, 8)).toEqual(['a']);
  });

  it('picks it when nothing says otherwise', () => {
    const scene = rectScene();
    scene.add({
      kind: 'mark', layer: 'main', id: asNodeId('label'),
      pose: { x: 4, y: 4, width: 30, height: 10 }, data: { kind: 'rect' },
    });
    expect(pickAt(scene, 8, 8)).toEqual(['a', 'label']);
  });

  it('round-trips through toJSON', () => {
    const scene = rectScene();
    scene.add({
      kind: 'mark', layer: 'main', id: asNodeId('label'), pickable: false,
      pose: { x: 4, y: 4, width: 30, height: 10 }, data: { kind: 'rect' },
    });
    const json = scene.toJSON();
    expect(json.nodes.find((n) => n.id === 'label')?.pickable).toBe(false);
    expect(json.nodes.find((n) => n.id === 'a')?.pickable).toBeUndefined();

    const restored = loadScene(json, {});
    expect(restored.get(asNodeId('label'))!.pickable).toBe(false);
    expect(pickAt(restored as never, 8, 8)).toEqual(['a']);
  });
});

describe('pickWalk — layers', () => {
  it('does not pick a node on a layer the scene has hidden', () => {
    const scene = rectScene();
    scene.setLayerVisible('main', false);
    expect(pickAt(scene, 5, 5)).toEqual([]);
  });

  it("does not pick a node on a layer the view does not paint", () => {
    const scene = rectScene();
    // The scene shows `main`; this view's layer order leaves it out.
    expect(pickAt(scene, 5, 5, { layerIsPainted: (l) => l !== 'main' })).toEqual([]);
  });

  it("a view's layer filter never resurrects a layer the scene hid", () => {
    const scene = rectScene();
    scene.setLayerVisible('main', false);
    expect(pickAt(scene, 5, 5, { layerIsPainted: () => true })).toEqual([]);
  });

  it('does not pick a node on a locked layer, though it still paints', () => {
    const scene = rectScene();
    scene.setLayerLocked('main', true);
    expect(pickAt(scene, 5, 5)).toEqual([]);
    scene.setLayerLocked('main', false);
    expect(pickAt(scene, 5, 5)).toEqual(['a']);
  });

  it('a query that samples paint can ask for locked nodes back', () => {
    const scene = rectScene();
    scene.setLayerLocked('main', true);
    const ids = pickWalk<RectPose>(scenePickSource(scene), {
      includeLocked: true,
      hits: (_n, p) => 5 >= p.x && 5 <= p.x + p.width && 5 >= p.y && 5 <= p.y + p.height,
      clipAdmits: () => true,
    });
    expect(ids).toEqual(['a']);
  });

  it("does not pick a child of a container on a locked layer", () => {
    const scene = rectScene();
    const box = scene.add({
      kind: 'group', layer: 'main', id: asNodeId('box'),
      pose: { x: 100, y: 100, width: 40, height: 40 }, data: { kind: 'group' },
    });
    scene.add({
      kind: 'mark', layer: 'top', id: asNodeId('kid'), parent: box,
      pose: { x: 0, y: 0, width: 40, height: 40 }, data: { kind: 'rect' },
    });
    expect(pickAt(scene, 105, 105)).toEqual(['box', 'kid']);
    scene.setLayerLocked('main', true);
    expect(pickAt(scene, 105, 105)).toEqual([]);
  });

  it('a marquee does not take a node on a locked layer', () => {
    const scene = rectScene();
    const all = { x: -10, y: -10, width: 100, height: 100 };
    expect(hitTestRect(scene as never, all)).toEqual(['a', 'b']);
    scene.setLayerLocked('main', true);
    expect(hitTestRect(scene as never, all)).toEqual([]);
    expect(sceneToAdapter(scene).hitTestArea!(all)).toEqual([]);
  });

  it('does not pick or marquee a hidden node, or anything under a hidden container', () => {
    const scene = rectScene();
    const box = scene.add({
      kind: 'group', layer: 'main', id: asNodeId('box'),
      pose: { x: 100, y: 100, width: 50, height: 50 }, data: { kind: 'rect' },
    });
    scene.add({
      kind: 'mark', layer: 'top', id: asNodeId('kid'), parent: box,
      pose: { x: 0, y: 0, width: 40, height: 40 }, data: { kind: 'rect' },
    });
    scene.setHidden(asNodeId('a'), true);
    scene.setHidden(box, true);
    expect(pickAt(scene, 5, 5)).toEqual([]);
    expect(pickAt(scene, 105, 105)).toEqual([]);
    expect(hitTestRect(scene as never, { x: -10, y: -10, width: 200, height: 200 })).toEqual(['b']);
  });

  it('does not pick a locked node, or anything under a locked container', () => {
    const scene = rectScene();
    const box = scene.add({
      kind: 'group', layer: 'main', id: asNodeId('box'),
      pose: { x: 100, y: 100, width: 50, height: 50 }, data: { kind: 'rect' },
    });
    scene.add({
      kind: 'mark', layer: 'top', id: asNodeId('kid'), parent: box,
      pose: { x: 0, y: 0, width: 40, height: 40 }, data: { kind: 'rect' },
    });
    scene.setLocked(box, true);
    expect(pickAt(scene, 105, 105)).toEqual([]);
    scene.setLocked(asNodeId('b'), true);
    expect(pickAt(scene, 30, 30)).toEqual(['a']);
  });

  it('passes through an annotation layer for a point pick and an area query alike', () => {
    const scene = createScene<{ kind: string }, 'main' | 'notes', RectPose>({
      systemLayers: [{ id: 'main' }, { id: 'notes', annotation: true }],
    });
    scene.add({ kind: 'mark', layer: 'main', id: asNodeId('a'), pose: { x: 0, y: 0, width: 40, height: 40 }, data: { kind: 'rect' } });
    scene.add({ kind: 'mark', layer: 'notes', id: asNodeId('n'), pose: { x: 0, y: 0, width: 40, height: 40 }, data: { kind: 'rect' } });
    expect(pickAt(scene as never, 5, 5)).toEqual(['a']);
    expect(hitTestRect(scene as never, { x: -10, y: -10, width: 100, height: 100 })).toEqual(['a']);
  });
});

describe('pickWalk — order and clips', () => {
  it('returns back-to-front, so the last element is the topmost', () => {
    const scene = rectScene();
    expect(pickAt(scene, 25, 25)).toEqual(['a', 'b']);
  });

  it('resolves each container clip once per query, however many children ask', () => {
    const scene = createScene<{ kind: string }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let clipCalls = 0;
    scene.add({
      kind: 'group', layer: 'main', id: asNodeId('box'),
      pose: { x: 0, y: 0, width: 100, height: 100 }, data: { kind: 'rect' },
      clipFromPose: (p): Path => {
        clipCalls++;
        return { kind: 'rect', x: p.x, y: p.y, width: p.width, height: p.height };
      },
    });
    for (const id of ['c1', 'c2', 'c3'].map(asNodeId)) {
      scene.add({
        kind: 'mark', layer: 'main', id, parent: asNodeId('box'),
        pose: { x: 10, y: 10, width: 20, height: 20 }, data: { kind: 'rect' },
      });
    }
    const hits = pickAt(scene, 15, 15);
    expect(hits).toEqual(['box', 'c1', 'c2', 'c3']);
    expect(clipCalls).toBe(1);
  });
});

describe('the four walks agree', () => {
  /**
   * The point walks and the area walks are different questions, so they cannot
   * be compared hit-for-hit. What they must agree on is *eligibility*: a node
   * gated out for one is gated out for all. These cases each disable a node by
   * one gate and assert every walk drops it.
   */
  const gates = [
    {
      name: 'a hidden layer',
      apply: (s: ReturnType<typeof rectScene>) => s.setLayerVisible('main', false),
    },
    {
      name: 'alpha 0',
      apply: (s: ReturnType<typeof rectScene>) => {
        s.overrides.set(asNodeId('a'), { alpha: 0 });
        s.overrides.set(asNodeId('b'), { alpha: 0 });
        s.overrides.commit();
      },
    },
  ];

  for (const gate of gates) {
    it(`drops a node gated out by ${gate.name} — point walk and area walk both`, () => {
      const scene = rectScene();
      const adapter = sceneToAdapter(scene);
      const wholeScene = { x: -10, y: -10, width: 200, height: 200 };

      // Before: every walk sees both nodes.
      expect(pickAt(scene, 25, 25)).toEqual(['a', 'b']);
      expect([...hitTestRect(scene as never, wholeScene)].sort()).toEqual(['a', 'b']);
      expect([...adapter.hitTestArea!(wholeScene)].sort()).toEqual(['a', 'b']);

      gate.apply(scene);

      expect(pickAt(scene, 25, 25)).toEqual([]);
      expect(hitTestRect(scene as never, wholeScene)).toEqual([]);
      expect(adapter.hitTestArea!(wholeScene)).toEqual([]);
    });
  }

  it('every walk reads the override pose, not the document pose', () => {
    const scene = rectScene();
    const adapter = sceneToAdapter(scene);
    const far = { x: 500, y: 500, width: 50, height: 50 };

    scene.overrides.set(asNodeId('a'), { pose: { x: 510, y: 510, width: 10, height: 10 } });
    scene.overrides.commit();

    // The point walk finds it where the override draws it, not at (0,0).
    expect(pickAt(scene, 515, 515)).toEqual(['a']);
    expect(pickAt(scene, 5, 5)).toEqual([]);
    // Both area walks agree.
    expect(hitTestRect(scene as never, far)).toEqual(['a']);
    expect(adapter.hitTestArea!(far)).toEqual(['a']);
  });

  it('a document reading picks at the document pose while an override is set', () => {
    const scene = rectScene();
    scene.overrides.set(asNodeId('a'), { pose: { x: 510, y: 510, width: 10, height: 10 } });
    scene.overrides.commit();

    const doc = documentOf(scene);
    expect(hitTestRect(doc as never, { x: 500, y: 500, width: 50, height: 50 })).toEqual([]);
    expect(hitTestRect(doc as never, { x: 0, y: 0, width: 10, height: 10 })).toEqual(['a']);
  });
});
