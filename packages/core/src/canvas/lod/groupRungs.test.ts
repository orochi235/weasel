/** A group whose own kind declares a ladder: the rung's painter draws it, in each view for itself, with what it keeps. */
import { afterEach, describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import { asNodeId, type RectPose } from 'core/scene/types';
import { buildSceneLayer } from '../sceneSlot/buildSceneLayer';
import { defaultDrawOne } from '../nodeDraw/defaultDrawOne';
import { registerNodeShape, type NodeShapeEntry } from '../shapeTrait/NodeShape';
import { wireSceneSlotToScene } from '../sceneSlot/sceneSlotWiring';
import { sceneToAdapter } from '../sceneAdapter/sceneAdapter';
import { createLodState } from './lodState';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 100, height: 100, dpr: 1 };
const keys: (object | undefined)[] = [];
/** Draws a chart as a summary below 50 px, keeping whichever of its marks is selected. */
const CHART: NodeShapeEntry = {
  id: 'test:chart',
  matches: (n) => (n.data as { chart?: boolean } | null)?.chart === true,
  paint: () => [],
  ladder: {
    rungs: [
      {
        id: 'summary', fromPx: 0, children: 'skip',
        keeps: (_node, children, { selected }) => children.filter((id) => selected.includes(id)),
        paint: (_node, _pose, ctx) => { keys.push(ctx?.viewKey); return [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 } }]; },
      },
      { id: 'full', fromPx: 50 },
    ],
  },
};

let dispose = () => {};
afterEach(() => { dispose(); keys.length = 0; });

function chartLayer() {
  dispose = registerNodeShape(CHART);
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const pose = { x: 0, y: 0, width: 20, height: 20 };
  scene.add({ id: asNodeId('chart'), kind: 'group', layer: 'main', pose, data: { chart: true } });
  for (const id of ['a', 'b']) scene.add({ id: asNodeId(id), kind: 'mark', layer: 'main', parent: asNodeId('chart'), pose, data: {} });
  const state = createLodState();
  const seen: string[] = [];
  const drawOne = (node: never, p: never, v: never, ctx: never) => { seen.push((node as { id: string }).id); return defaultDrawOne(node, p, v, ctx); };
  const wired = wireSceneSlotToScene({ drawOne: drawOne as never, cache: true }, scene, undefined, undefined, state);
  const layer = buildSceneLayer(wired as never, sceneToAdapter(scene) as never, undefined, () => null, { id: 'scene:main', forLayer: 'main' });
  const envelope = (selection: string[], viewId: string | null = null) => ({ viewId, getChromeState: () => ({ selection }) });
  return {
    layer, state, envelope,
    drawn: (selection: string[], viewId?: string | null) => { seen.length = 0; layer.draw(envelope(selection, viewId), VIEW, DIMS); return [...seen]; },
  };
}

describe('a group’s own ladder', () => {
  it('paints the rung its kind’s painter declares, and what the view has selected in it', () => {
    const { drawn } = chartLayer();
    expect(drawn([])).toEqual(['chart']);
    expect(drawn(['b'])).toEqual(['chart', 'b']);
  });

  it('hands the rung one key per view, and none for a tile', () => {
    const { drawn, layer, envelope } = chartLayer();
    drawn([]);
    drawn([]);
    drawn([], 'inset');
    layer.draw(envelope([]), VIEW, { ...DIMS, bake: true });
    expect(keys[0]).toBeDefined();
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).toBeDefined();
    expect(keys[2]).not.toBe(keys[0]);
    expect(keys[3]).toBeUndefined();
  });

  it('draws a kept layer again when the selection in a folded group moves, and not for one in a layer with none', () => {
    const { drawn, layer, envelope, state } = chartLayer();
    const deps = (selection: string[]) => JSON.stringify(layer.deps!(envelope(selection), VIEW, DIMS));
    expect(deps(['a'])).toBe(deps([]));
    drawn([]);
    expect(state.skips('chart')).toBe(true);
    expect(deps(['a'])).not.toBe(deps([]));
  });
});
