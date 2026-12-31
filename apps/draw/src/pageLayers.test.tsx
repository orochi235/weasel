import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { asNodeId } from '@weasel-js/core';
import { rectPath } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { OUT_OF_SCOPE_ALPHA, type NodeScope } from '@weasel-js/modes';
import { solid } from '@weasel-js/paint';
import { useDrawEnteredGroup } from './modality/enteredGroup';
import { useLoupeSource } from './pageLayers';
import { drawScene } from './testScenes';

const pose = { x: 0, y: 0, width: 10, height: 10 };
const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function sceneWithGroup() {
  const scene = drawScene();
  const mark = (id: string, parent?: string) => scene.add({
    id: asNodeId(id), kind: 'mark', layer: 'default', pose, ...(parent ? { parent: asNodeId(parent) } : {}),
    data: { path: rectPath(0, 0, 10, 10), fill: { paint: solid('#ff0000') } },
  } as never);
  scene.add({ id: asNodeId('g'), kind: 'group', layer: 'default', pose, data: {} } as never);
  mark('in', 'g');
  mark('out');
  return scene;
}

/** A mode's dim: `dimmed` drawn at `alpha`, everything else lit. */
function modeDim(dimmed: string | null, alpha = 0.5): NodeScope & { set(id: string | null): void } {
  const listeners = new Set<() => void>();
  let version = 0;
  return {
    alphaFor: (id) => (id === dimmed ? alpha : 1),
    isPointerInteractive: () => true,
    getVersion: () => version,
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    set(id) { dimmed = id; version += 1; for (const fn of listeners) fn(); },
  };
}

/** The alphas the source's scene layer wraps nodes in. */
function alphas(commands: readonly DrawCommand[]): number[] {
  return commands.flatMap((c) => {
    const own = c.kind === 'group' && typeof c.alpha === 'number' ? [c.alpha] : [];
    return [...own, ...(c.kind === 'group' ? alphas(c.children) : [])];
  });
}

function mount(scoping: NodeScope) {
  const scene = sceneWithGroup();
  const { result } = renderHook(() => {
    const group = useDrawEnteredGroup(scene);
    return { group, source: useLoupeSource(scene, [], '#ffffff', { scoping, group: group.scope }) };
  });
  const sceneLayer = () => result.current.source.find((l) => l.id === 'loupe-scene')!;
  const drawn = () => alphas(sceneLayer().draw(undefined, view, { width: 100, height: 100 } as never));
  return { result, sceneLayer, drawn };
}

describe('useLoupeSource', () => {
  it('draws a node outside the entered group at the dim the canvas draws it at, and lit again on leaving', () => {
    const { result, sceneLayer, drawn } = mount(modeDim(null));
    expect(drawn()).toEqual([]);
    const repaint = vi.fn();
    const off = sceneLayer().subscribe!(repaint);
    act(() => result.current.group.entered.enter(asNodeId('g')));
    expect(repaint).toHaveBeenCalled();
    expect(drawn()).toEqual([OUT_OF_SCOPE_ALPHA]);
    act(() => result.current.group.entered.leaveAll());
    expect(drawn()).toEqual([]);
    off();
  });

  it("draws a node a mode dims at the mode's alpha, and repaints when the mode's dim changes", () => {
    const scoping = modeDim('out', 0.5);
    const { sceneLayer, drawn } = mount(scoping);
    expect(drawn()).toEqual([0.5]);
    const repaint = vi.fn();
    sceneLayer().subscribe!(repaint);
    act(() => scoping.set(null));
    expect(repaint).toHaveBeenCalled();
    expect(drawn()).toEqual([]);
  });
});
