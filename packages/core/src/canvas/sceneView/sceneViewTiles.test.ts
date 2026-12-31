/** What a tiled layer of a detached view shows, and how soon after a change. */
import { describe, expect, it } from 'vitest';
import { createColorOverrideRegistry } from '@weasel-js/animator';
import { createScene } from 'core/scene/scene';
import { asNodeId as id, type RectPose } from 'core/scene/types';
import type { ProposedNode } from '@weasel-js/routing';
import { createAlphaChanges } from './alphaChanges';
import { drawOne, quadsIn, tiledView, xsIn } from './tiledView.fixture';

const at = (x: number, y = 10): RectPose => ({ x, y, width: 10, height: 10 });

function sceneOf() {
  return createScene<null, 'under' | 'main' | 'over', RectPose>({
    systemLayers: [{ id: 'under' }, { id: 'main' }, { id: 'over' }],
    initial: [
      { id: id('u'), kind: 'mark', layer: 'under', pose: at(1), data: null },
      { id: id('a'), kind: 'mark', layer: 'main', pose: at(20), data: null },
      { id: id('b'), kind: 'mark', layer: 'main', pose: at(200, 200), data: null },
      { id: id('o'), kind: 'mark', layer: 'over', pose: at(3), data: null },
    ],
  });
}
const TILES = { main: { tilePx: 64, fadeMs: 0 } };

describe('a tiled layer of a detached view', () => {
  it('draws from tiles in its place among the layers drawn live', () => {
    const v = tiledView(sceneOf(), TILES);
    const out = v.settle();
    expect(v.host.stats().liveDraws).toBe(0);
    expect(quadsIn(out)).toBeGreaterThan(0);
    expect(xsIn(out)).toEqual([1, 3]);
    const order = [...new Set(xsIn(out, v.baker))];
    expect(order[0]).toBe(1);
    expect(order.at(-1)).toBe(3);
    expect(new Set(order)).toEqual(new Set([1, 20, 200, 3]));
  });

  it('bakes nothing again for a pan over tiles it holds', () => {
    const v = tiledView(sceneOf(), TILES);
    v.settle();
    v.frame({ x: 5, y: 5, scale: { x: 1, y: 1 } });
    expect(v.host.stats().baked).toBe(0);
  });

  it('shows an edit on the next frame, drawn live where it lands, and then from a tile', () => {
    const scene = sceneOf();
    const v = tiledView(scene, TILES);
    v.settle();
    scene.setPose(id('a'), at(40));
    const now = v.frame();
    expect(xsIn(now)).toContain(40);
    expect(xsIn(now, v.baker)).not.toContain(20);
    const then = v.settle();
    expect(xsIn(then)).not.toContain(40);
    expect(xsIn(then, v.baker)).toContain(40);
  });

  it('shows a pose override on the next frame, and its end', () => {
    const scene = sceneOf();
    const v = tiledView(scene, TILES);
    v.settle();
    scene.overrides.set(id('a'), { pose: at(44) });
    expect(xsIn(v.frame())).toContain(44);
    scene.overrides.clearAll();
    const after = v.frame();
    expect(xsIn(after, v.baker)).toContain(20);
    expect(xsIn(after, v.baker)).not.toContain(44);
  });

  it('shows a node a gesture would add while it is proposed, between its siblings, and bakes it into no tile', () => {
    const scene = sceneOf();
    const v = tiledView(scene, TILES);
    const before = v.settle();
    const node: ProposedNode = { id: 'new', kind: 'mark', layer: 'main', parent: null, index: 2, pose: at(26), data: null };
    const hold = scene.overrides.hold();
    hold.show([], [node]);
    const during = v.frame();
    expect(xsIn(during)).toEqual([1, 20, 26, 200, 3]);
    expect(v.host.owesFrame()).toBe(false);
    expect([...v.baker.drawn.values()].some((cmds) => xsIn(cmds).includes(26))).toBe(false);
    hold.show([], []);
    expect(v.frame()).toEqual(before);
  });

  it('shows a proposed node under every copy of the container it would join', () => {
    const scene = createScene<null, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [{
        id: id('g'), kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 50, height: 50 }, data: null,
        copiesFromPose: () => [[1, 0, 0, 1, 256, 128]],
      }],
    });
    const v = tiledView(scene, TILES);
    v.settle();
    scene.overrides.hold().show([], [{ id: 'new', kind: 'mark', layer: 'main', parent: 'g', pose: at(5), data: null }]);
    const clips = JSON.stringify(v.frame());
    // The spots its box and its copy's box stand in, 64 units a side.
    expect(v.host.stats().liveDraws).toBe(1);
    const spots = v.frame().flatMap(function quads(c): string[] {
      return c.kind === 'group' ? c.children.flatMap(quads) : c.kind === 'tile' ? [`${c.x},${c.y}`] : [];
    });
    expect(clips).toContain('"clip"');
    expect(spots).not.toContain('0,0');
    expect(spots).not.toContain('256,128');
    expect(spots).toContain('128,128');
  });

  it('bakes again the nodes a new alpha dims', () => {
    const scene = sceneOf();
    const v = tiledView(scene, TILES);
    v.settle();
    const changes = createAlphaChanges();
    v.paint.alphaFor = (n) => (n === 'a' ? 0.5 : 1);
    v.kept.repaint(changes.next(scene.nodes.keys(), v.paint.alphaFor));
    expect(JSON.stringify(v.frame())).toContain('"alpha":0.5');
    v.settle();
    expect([...v.baker.drawn.values()].some((c) => JSON.stringify(c).includes('"alpha":0.5'))).toBe(true);
    v.paint.alphaFor = () => 1;
    v.kept.repaint(changes.next(scene.nodes.keys(), v.paint.alphaFor));
    v.settle();
    expect([...v.baker.drawn.values()].some((c) => JSON.stringify(c).includes('"alpha":0.5'))).toBe(false);
  });

  it('draws live where an animator paints over a node, and bakes once it has stopped moving', () => {
    const scene = sceneOf();
    const v = tiledView(scene, TILES);
    v.settle();
    const colorOverrides = createColorOverrideRegistry();
    v.paint.overrides = { colorOverrides };
    v.frame();
    expect(v.host.stats().liveDraws).toBe(0);
    colorOverrides.set('a', 'fill', [1, 0, 0, 1]);
    expect(xsIn(v.frame())).toContain(20);
    expect(xsIn(v.settle())).not.toContain(20);
    colorOverrides.clear('a', 'fill');
    expect(xsIn(v.frame())).toContain(20);
  });

  it('bakes every tile again under another painter', () => {
    const v = tiledView(sceneOf(), TILES);
    v.settle();
    v.paint.drawOne = ((node: unknown, pose: RectPose) => drawOne(node, { ...pose, x: pose.x + 1 })) as never;
    expect(new Set(xsIn(v.settle(), v.baker))).toEqual(new Set([2, 21, 201, 4]));
    v.frame();
    expect(v.host.stats().baked).toBe(0);
  });

  it('leaves no old ink where a painter that gives no bounds draws away from its nodes', () => {
    const scene = sceneOf();
    const v = tiledView(scene, TILES);
    v.paint.drawOne = ((node: unknown, pose: RectPose) => drawOne(node, { ...pose, x: pose.x + 200 })) as never;
    v.paint.paintBounds = undefined;
    v.settle();
    scene.setPose(id('a'), at(40));
    const xs = xsIn(v.settle(), v.baker);
    expect(xs).toContain(240);
    expect(xs).not.toContain(220);
  });

  it('frees a layer\'s tiles once the view hides it', () => {
    const scene = sceneOf();
    const v = tiledView(scene, TILES);
    v.settle();
    expect(v.baker.drawn.size).toBeGreaterThan(0);
    scene.setLayerVisible('main', false);
    v.frame();
    expect(v.baker.drawn.size).toBe(0);
  });
});
