import { describe, it, expect } from 'vitest';
import { BETWEEN_GESTURES } from '@weasel-js/routing';
import { selectAllAction } from './selectAll';
import { IDENTITY_POSE_COMPOSITION, createScene, asNodeId } from '@weasel-js/core/engine';

describe('selectAllAction (descriptor)', () => {
  it('id="selectAll", label="Select All"', () => {
    expect(selectAllAction.id).toBe('selectAll');
    expect(selectAllAction.label).toBe('Select All');
  });

  it('defaultBinding = { kind: "key", key: "a", mods: { mod: true } }', () => {
    expect(selectAllAction.defaultBinding).toEqual([{ spec: { kind: 'key', key: 'a', mods: { mod: true }, phase: BETWEEN_GESTURES }, opts: { id: 'selectAll.key' } }]);
  });

  it('invoker.timing = "immediate"', () => {
    expect(selectAllAction.invoker?.timing).toBe('immediate');
  });
});

describe('selectAllAction (behavior)', () => {
  const run = (scene: unknown): string[] => {
    const picked: string[][] = [];
    (selectAllAction.invoker as { run(deps: never, params: never): void }).run(
      { scene, selection: { set: (ids: string[]) => picked.push(ids) } } as never,
      undefined as never,
    );
    return picked[0] ?? [];
  };

  const sceneWithHiddenLayer = () => {
    const scene = createScene<{ v: number }, 'base' | 'fx', { x: number }>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'base' as const }],
    });
    scene.addLayer({ id: 'fx', name: 'Effects' });
    scene.add({ kind: 'mark', id: asNodeId('shown'), layer: 'base', data: { v: 1 }, pose: { x: 0 } });
    scene.add({ kind: 'mark', id: asNodeId('hidden'), layer: 'fx', data: { v: 2 }, pose: { x: 0 } });
    return scene;
  };

  it('selects every node while both layers are visible', () => {
    expect(run(sceneWithHiddenLayer())).toEqual(['shown', 'hidden']);
  });

  it('skips nodes the user cannot see, so Cmd+A then Delete cannot take them', () => {
    const scene = sceneWithHiddenLayer();
    scene.setLayerVisible('fx', false);
    expect(run(scene)).toEqual(['shown']);
  });

  it('skips a hidden or locked node, and what sits under one', () => {
    const scene = sceneWithHiddenLayer();
    const box = scene.add({ kind: 'group', id: asNodeId('box'), layer: 'base', data: { v: 3 }, pose: { x: 0 } });
    scene.add({ kind: 'mark', id: asNodeId('kid'), layer: 'base', data: { v: 4 }, pose: { x: 0 }, parent: box });
    scene.setHidden(box, true);
    scene.setLocked(asNodeId('hidden'), true);
    expect(run(scene)).toEqual(['shown']);
  });

  it('skips nodes on a locked layer, and takes them again once unlocked', () => {
    const scene = sceneWithHiddenLayer();
    scene.setLayerLocked('fx', true);
    expect(run(scene)).toEqual(['shown']);
    scene.setLayerLocked('fx', false);
    expect(run(scene)).toEqual(['shown', 'hidden']);
  });

  it('skips a child whose container sits on a locked layer', () => {
    const scene = sceneWithHiddenLayer();
    const box = scene.add({ kind: 'group', id: asNodeId('box'), layer: 'base', data: { v: 3 }, pose: { x: 0 } });
    scene.add({ kind: 'mark', id: asNodeId('kid'), layer: 'fx', data: { v: 4 }, pose: { x: 0 }, parent: box });
    scene.setLayerLocked('base', true);
    expect(run(scene)).toEqual(['hidden']);
  });

});

describe('selectAllAction — groups', () => {
  const nested = () => {
    const scene = createScene<{ v: number }, 'base', { x: number }>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'base' as const }],
    });
    const box = scene.add({ kind: 'group', id: asNodeId('box'), layer: 'base', data: { v: 1 }, pose: { x: 0 } });
    const inner = scene.add({ kind: 'group', id: asNodeId('inner'), layer: 'base', data: { v: 2 }, pose: { x: 0 }, parent: box });
    scene.add({ kind: 'mark', id: asNodeId('kid'), layer: 'base', data: { v: 3 }, pose: { x: 0 }, parent: box });
    scene.add({ kind: 'mark', id: asNodeId('deep'), layer: 'base', data: { v: 4 }, pose: { x: 0 }, parent: inner });
    scene.add({ kind: 'mark', id: asNodeId('loose'), layer: 'base', data: { v: 5 }, pose: { x: 0 } });
    return scene;
  };
  const runIn = (scene: unknown, entered: string | null): string[] => {
    const picked: string[][] = [];
    (selectAllAction.invoker as { run(deps: never, params: never): void }).run(
      { scene, selection: { set: (ids: string[]) => picked.push(ids) }, enteredGroup: { get: () => entered } } as never,
      undefined as never,
    );
    return picked[0] ?? [];
  };

  it('selects a group alone, not its members beside it, as a press would', () => {
    expect(runIn(nested(), null)).toEqual(['box', 'loose']);
  });

  it('inside an entered group, selects its direct members and not what a nested group holds', () => {
    expect(runIn(nested(), 'box')).toEqual(['inner', 'kid']);
  });
});

describe('selectAllAction — the asking view', () => {
  it('leaves out a layer the asking view does not paint, though the scene shows it', () => {
    const scene = createScene<{ v: number }, 'base' | 'fx', { x: number }>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'base' as const }],
    });
    scene.addLayer({ id: 'fx', name: 'Effects' });
    scene.add({ kind: 'mark', id: asNodeId('shown'), layer: 'base', data: { v: 1 }, pose: { x: 0 } });
    scene.add({ kind: 'mark', id: asNodeId('elsewhere'), layer: 'fx', data: { v: 2 }, pose: { x: 0 } });

    const picked: string[][] = [];
    (selectAllAction.invoker as { run(deps: never, params: never): void }).run(
      {
        scene,
        selection: { set: (ids: string[]) => picked.push(ids) },
        view: { layerIsPainted: (layer: string) => layer !== 'fx' },
      } as never,
      undefined as never,
    );

    expect(picked[0]).toEqual(['shown']);
  });

  it('declares the view dep, so a routed dispatch can hand it one', () => {
    expect(selectAllAction.requires).toContain('view');
  });
});

describe('selectAllAction — nothing to select', () => {
  const setup = () => {
    const scene = createScene<object, 'base' | 'fx', { x: number }>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'base' as const }] });
    scene.addLayer({ id: 'fx', name: 'Effects' });
    scene.add({ kind: 'mark', id: asNodeId('a'), layer: 'fx', data: {}, pose: { x: 0 } });
    scene.add({ kind: 'group', id: asNodeId('empty'), layer: 'fx', data: {}, pose: { x: 0 } });
    return scene;
  };
  const picksWith = (deps: object): string[][] => {
    const picked: string[][] = [];
    (selectAllAction.invoker as { run(deps: never, params: never): void }).run(
      { selection: { set: (ids: string[]) => picked.push(ids) }, ...deps } as never, undefined as never,
    );
    return picked;
  };

  it('clears the selection when every layer is hidden', () => {
    const scene = setup();
    scene.setLayerVisible('fx', false);
    expect(picksWith({ scene })).toEqual([[]]);
  });

  it('clears a selection the asking view does not paint', () => {
    expect(picksWith({ scene: setup(), view: { layerIsPainted: (l: string) => l !== 'fx' } })).toEqual([[]]);
  });

  it('clears it in an entered group that holds nothing', () => {
    expect(picksWith({ scene: setup(), enteredGroup: { get: () => 'empty' } })).toEqual([[]]);
  });

  it('leaves it alone with no scene', () => {
    expect(picksWith({})).toEqual([]);
  });
});

describe('selectAllAction — a group that shows nothing', () => {
  const pose = { x: 0, y: 0, width: 10, height: 10 };
  const setup = (data: object = {}) => {
    const scene = createScene<object, 'base' | 'fx'>({ systemLayers: [{ id: 'base' as const }] });
    scene.addLayer({ id: 'fx', name: 'Effects' });
    const outer = scene.add({ kind: 'group', id: asNodeId('outer'), layer: 'base', data, pose });
    const inner = scene.add({ kind: 'group', id: asNodeId('inner'), layer: 'base', data: {}, pose, parent: outer });
    const a = scene.add({ kind: 'mark', id: asNodeId('a'), layer: 'fx', data: {}, pose, parent: inner });
    const b = scene.add({ kind: 'mark', id: asNodeId('b'), layer: 'fx', data: {}, pose, parent: inner });
    return { scene, a, b };
  };
  const pick = (scene: unknown, view?: object): string[] => {
    let picked: string[] = [];
    (selectAllAction.invoker as { run(deps: never, params: never): void }).run(
      { scene, view, selection: { set: (ids: string[]) => { picked = ids; } } } as never, undefined as never,
    );
    return picked;
  };

  it('is left out once everything under it is hidden, at any depth', () => {
    const { scene, a, b } = setup();
    scene.setHidden(a, true);
    expect(pick(scene)).toEqual(['outer']);
    scene.setHidden(b, true);
    expect(pick(scene)).toEqual([]);
  });

  it('is left out where its content’s layer is hidden, or not painted by the asking view', () => {
    const { scene } = setup();
    expect(pick(scene, { layerIsPainted: (l: string) => l !== 'fx' })).toEqual([]);
    expect(pick(scene, { layerIsPainted: () => true })).toEqual(['outer']);
    scene.setLayerVisible('fx', false);
    expect(pick(scene)).toEqual([]);
  });

  it('is selected for a box of its own', () => {
    const { scene } = setup({ background: { paint: { color: '#ff0000' } } });
    scene.setLayerVisible('fx', false);
    expect(pick(scene)).toEqual(['outer']);
  });

  it('is selected with no children, and as a boolean group, which draws itself', () => {
    const { scene } = setup();
    scene.setLayerVisible('fx', false);
    scene.add({ kind: 'group', id: asNodeId('bare'), layer: 'base', data: {}, pose });
    const bool = scene.add({ kind: 'group', id: asNodeId('bool'), layer: 'base', data: {}, pose, consumesChildren: true });
    scene.add({ kind: 'mark', layer: 'fx', data: {}, pose, parent: bool });
    expect(pick(scene)).toEqual(['bare', 'bool']);
  });
});
