/** A diagram zoomed out: what each container draws at each size, and what a press, a marquee and a snap land on there. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  asNodeId, buildSceneViewCommands, createLodState, createScene, defaultDrawOne, pickWalk, scenePickIds, scenePickSource, type AnyScene, type RectPose,
} from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import { CONTAINER_LADDER_PX } from './containerLadder';
import { withDiagramRegistry } from './edge';
import { diagramScene, type DiagramData } from './fromData';
import { registerDiagramShape } from './shape';
import type { DiagramSceneData } from './dataTypes';

let dispose = () => {};
beforeEach(() => { dispose = registerDiagramShape(); });
afterEach(() => { dispose(); });

const DATA: DiagramData = {
  nodes: [
    { id: 'member', lines: ['Member'], at: { x: 60, y: 60 } },
    { id: 'table', rows: [{ kind: 'header', text: 'Orders' }, { kind: 'label', text: 'id' }, { kind: 'divider' }, { kind: 'label', text: 'total' }], width: 200, at: { x: 600, y: 0 } },
    { id: 'plain', lines: ['Plain'], width: 200, at: { x: 900, y: 0 } },
  ],
  edges: [],
  containers: [{ id: 'box', role: 'container', label: 'Service', box: { x: 0, y: 0, width: 400, height: 300 }, members: ['member'] }],
} as DiagramData;

function sceneOf() {
  const scene = createScene<DiagramSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry<RectPose>() });
  for (const spec of diagramScene(DATA, { layout: 'none' })) scene.add(spec as never);
  return scene;
}

/** A view of `scene`: draws it with each node's longest side at `px / 400` of its world size, and what each was painted as. */
function viewOf(scene: ReturnType<typeof sceneOf>) {
  const state = createLodState();
  return {
    state,
    /** Every node painted, with its rung, when the 400-unit container is `px` wide. */
    draw(px: number) {
      const painted: Record<string, string> = {};
      const view = { x: 0, y: 0, scale: { x: px / 400, y: px / 400 } };
      const commands = buildSceneViewCommands(scene, view, ((node: { id: string }, pose: RectPose, v: never, ctx: { rung?: string }) => {
        painted[node.id] = ctx?.rung ?? 'full';
        return defaultDrawOne(node as never, pose, v, ctx as never);
      }) as never, undefined, undefined, undefined, undefined, undefined, 1, view, { state });
      return { painted, commands };
    },
  };
}

/** Every `pickId` on `commands`, innermost. */
function pickIdsIn(commands: readonly DrawCommand[]): Set<number> {
  const out = new Set<number>();
  const walk = (cmds: readonly DrawCommand[]): void => {
    for (const c of cmds) if (c.kind === 'group') { if (c.pickId !== undefined && c.children.length > 0) out.add(c.pickId); walk(c.children); }
  };
  walk(commands);
  return out;
}

describe('a region zoomed out', () => {
  it('draws what it holds, then its header and title, then its box, then nothing', () => {
    const { draw } = viewOf(sceneOf());
    const at = (px: number) => { const { painted } = draw(px); return ['box', 'box/title', 'member'].map((id) => painted[id]); };
    expect(at(400)).toEqual(['full', 'full', 'full']);
    // Off each rung at 0.67 of its threshold. The title is 13 units, so its own ladder has it as bars or backdrop.
    expect(at(CONTAINER_LADDER_PX.full * 0.6)).toEqual(['header', expect.stringMatching(/full|greek|backdrop/), undefined]);
    expect(at(CONTAINER_LADDER_PX.header * 0.6)).toEqual(['box', undefined, undefined]);
    expect(at(CONTAINER_LADDER_PX.box * 0.6)).toEqual([undefined, undefined, undefined]);
  });

  it('draws the same header strip at `header` as at `full`', () => {
    const { draw } = viewOf(sceneOf());
    const strokes = (px: number) => JSON.stringify(draw(px).commands).split('"kind":"path"').length;
    expect(strokes(48)).toBeLessThan(strokes(400));
    expect(strokes(48)).toBeGreaterThan(strokes(16));
  });

  it('saves the same document at every zoom', () => {
    const scene = sceneOf();
    const before = JSON.stringify(scene.toJSON());
    const { draw } = viewOf(scene);
    for (const px of [400, 48, 16, 2, 400]) draw(px);
    expect(JSON.stringify(scene.toJSON())).toBe(before);
  });
});

describe('a body with a header row zoomed out', () => {
  it('keeps its header row and drops the rest', () => {
    const { draw } = viewOf(sceneOf());
    // 200 units wide: 60 px when the container is 120.
    const { painted } = draw(96);
    expect(painted.table).toBe('header');
    const rows = Object.keys(painted).filter((id) => id.startsWith('table/'));
    expect(rows).toHaveLength(1);
    expect(sceneOf().get(asNodeId(rows[0]!))!.data.text).toBe('Orders');
  });

  it('leaves a body with no header row to its one drawing', () => {
    const { draw } = viewOf(sceneOf());
    const { painted } = draw(4);
    expect(painted.plain).toBe('full');
  });
});

describe('what is hit', () => {
  const hits = (x: number, y: number) => ({
    hits: (_n: unknown, p: RectPose) => x >= p.x && x <= p.x + p.width && y >= p.y && y <= p.y + p.height, clipAdmits: () => true,
  });
  const pick = (scene: AnyScene, state: ReturnType<typeof createLodState>, x: number, y: number) =>
    pickWalk(scenePickSource(scene, { lod: state }), hits(x, y) as never);

  it('is the container wherever its header, title or body shows', () => {
    const scene = sceneOf();
    const { state, draw } = viewOf(scene);
    draw(400);
    expect(pick(scene as never, state, 70, 70)).toEqual(['box', 'member']);
    for (const px of [48, 16]) {
      draw(px);
      for (const [x, y] of [[70, 70], [200, 10]] as const) expect(pick(scene as never, state, x, y)).toEqual(['box']);
    }
    draw(2);
    expect(pick(scene as never, state, 70, 70)).toEqual([]);
  });

  it('carries the container’s id in an id frame, its title included', () => {
    const scene = sceneOf();
    const { draw } = viewOf(scene);
    const { commands } = draw(48);
    const named = [...pickIdsIn(commands)].map((n) => scenePickIds(scene).idOfPickId(n));
    expect(named).toContain('box');
    expect(named).not.toContain('box/title');
    expect(named).not.toContain('member');
  });
});
