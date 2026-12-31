import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { SceneCanvas, asNodeId, createScene, worldPoseOf, type FeaturePreset, type RectPose } from '@weasel-js/core';
import type { SelectionApi } from '@weasel-js/routing';
import { createEnteredGroup } from '@weasel-js/core/engine';
import { useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import type { StoatData, StoatLayer } from './model';
import { stoatPreset } from './preset';
import { stoatPreset as stoatPreset19 } from '../19-snapping/preset';
import { stoatPreset as stoatPreset17 } from '../17-presets/preset';
import { stoatPreset as stoatPreset20 } from '../20-schemas/preset';
import { stoatPreset as stoatPreset21 } from '../21-surfaces/preset';
import { stoatPreset as stoatPreset22 } from '../22-editing/preset';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});
afterEach(cleanup);

const GROUP = asNodeId('group');

describe.each([
  ['17', stoatPreset17], ['18', stoatPreset], ['19', stoatPreset19], ['20', stoatPreset20], ['21', stoatPreset21],
  ['22', stoatPreset22],
])("step %s's box insert", (_step, preset: FeaturePreset) => {
  const FEATURES = [presets.draw, preset];

  /** A canvas with the box tool active over a scene holding one group, turned by `rotation`. */
  function setup(rotation = 0) {
    const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop', locked: true }, { id: 'boxes' }] });
    scene.add({ id: GROUP, kind: 'group', layer: 'boxes', pose: { x: 100, y: 20, width: 150, height: 150, rotation }, data: { role: 'group' } });
    const entered = createEnteredGroup(scene);
    const held: { selection: SelectionApi | null } = { selection: null };
    function Canvas() {
      const selection = useSelection({ scene, mode: 'multiple' });
      held.selection = selection;
      return (
        <SceneCanvas
          scene={scene} features={FEATURES} width={300} height={200} enteredGroup={entered} selection={selection}
          defaultActiveTool="box"
        />
      );
    }
    const { container } = render(<Canvas />);
    const canvas = container.querySelector('canvas')!;
    const fire = (type: string, x: number, y: number) => act(() => {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0, buttons: type === 'pointerup' ? 0 : 1,
      }));
    });
    /** Draws from (120, 40) to (180, 90), running `during` just before the release. */
    const draw = (during = () => {}) => {
      fire('pointerdown', 120, 40);
      fire('pointermove', 150, 60);
      fire('pointermove', 180, 90);
      act(during);
      fire('pointerup', 180, 90);
    };
    /** Drags from (120, 40) to `to` through the point halfway. */
    const drag = (to: { x: number; y: number }) => {
      fire('pointerdown', 120, 40);
      fire('pointermove', (120 + to.x) / 2, (40 + to.y) / 2);
      fire('pointermove', to.x, to.y);
      fire('pointerup', to.x, to.y);
    };
    const boxes = () => scene.renderOrderNodes().filter((n) => n.data.role === 'box');
    return { scene, entered, draw, drag, boxes, selection: () => held.selection! };
  }

  const worldCenter = (scene: ReturnType<typeof setup>['scene'], id: ReturnType<typeof asNodeId>) => {
    const { x, y, width, height } = worldPoseOf(scene, id, 'document') as RectPose;
    return { x: x + width / 2, y: y + height / 2 };
  };

  it.each([0, Math.PI / 2])('puts a box drawn inside an entered group turned %d in that group, where it was drawn', (rotation) => {
    const { scene, entered, draw, boxes } = setup(rotation);
    act(() => entered.enter(GROUP));
    draw();
    const [box] = boxes();
    expect(box.parent).toBe(GROUP);
    const drawn = worldCenter(scene, box.id);
    expect(drawn.x).toBeCloseTo(150);
    expect(drawn.y).toBeCloseTo(65);
    // Moving the group carries the box.
    act(() => scene.setPose(GROUP, { ...scene.get(GROUP)!.pose, y: 60 }));
    expect(worldCenter(scene, box.id).y).toBeCloseTo(105);
    // One undo takes the move back, and the next takes the box and its label.
    act(() => { scene.undo(); });
    act(() => { scene.undo(); });
    expect(scene.childrenOf(GROUP)).toEqual([]);
  });

  it('puts a box drawn with no group entered on the boxes layer, at the top of the tree', () => {
    const { draw, boxes } = setup();
    draw();
    expect(boxes()).toMatchObject([{ parent: null, layer: 'boxes', pose: { x: 120, y: 40, width: 60, height: 50 } }]);
  });

  it.each(['before', 'during'])('draws nothing when the boxes layer is locked %s the drag', (when) => {
    const { scene, draw, boxes } = setup();
    const lock = () => scene.setLayerLocked('boxes', true);
    if (when === 'before') act(lock);
    draw(when === 'during' ? lock : undefined);
    expect(boxes()).toEqual([]);
    expect(scene.historyEntries().map((entry) => entry.label)).not.toContain('Draw box');
  });

  const FLAT = [['level', { x: 200, y: 40 }], ['vertical', { x: 120, y: 120 }]] as const;
  it.each(FLAT)('makes no box from a %s drag, whose preview draws nothing', (_how, to) => {
    const { scene, drag, boxes, selection } = setup();
    act(() => selection().set([GROUP]));
    drag(to);
    expect(boxes()).toEqual([]);
    expect(scene.historyEntries().map((entry) => entry.label)).not.toContain('Draw box');
    expect(selection().get()).toEqual([GROUP]);
  });
});
