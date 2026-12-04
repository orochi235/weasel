import { createScene } from '@weasel-js/core';
import { HORIZONTAL_AXIS, isSymmetryGroup, symmetryOf } from '@weasel-js/symmetry';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { DRAW_REGISTRY, type DrawScene } from './drawDocument';
import { drawPrefs } from './prefs';
import { useSymmetry } from './useSymmetry';

const PAGE = { width: 600, height: 800 };

beforeEach(() => act(() => drawPrefs().reset()));

const newScene = (): DrawScene => createScene({ systemLayers: [{ id: 'default' }], registry: DRAW_REGISTRY });
const groups = (scene: DrawScene) => scene.renderOrderNodes().filter((n) => isSymmetryGroup(scene as never, n.id));
const insertInto = (r: { current: ReturnType<typeof useSymmetry> }) => r.current.contribution.deps!.insertInto!(() => undefined)!.get();

type Hook = { current: ReturnType<typeof useSymmetry> };
const toggle = (r: Hook) => act(() => r.current.commands.toggleSymmetry());
const isOn = (r: Hook) => r.current.commands.symmetryOn;

describe('useSymmetry', () => {
  it('starts off, drawing into nothing', () => {
    const scene = newScene();
    const { result } = renderHook(() => useSymmetry(scene, PAGE));
    expect(isOn(result)).toBe(false);
    expect(groups(scene)).toHaveLength(0);
    expect(insertInto(result)).toBeNull();
  });

  it('turns on into a group at the page center, of the kind the axis preference names', () => {
    act(() => drawPrefs().set('view.symmetry.axis', 'both'));
    const scene = newScene();
    const { result } = renderHook(() => useSymmetry(scene, PAGE));
    toggle(result);
    expect(isOn(result)).toBe(true);
    const [group] = groups(scene);
    expect(insertInto(result)).toBe(group!.id);
    expect(symmetryOf(scene as never, group!.id)).toMatchObject({
      center: { x: 300, y: 400 }, spec: { kind: 'both', angle: HORIZONTAL_AXIS },
    });
  });

  it('turns the group it has when the axis preference changes, rather than making another', () => {
    const scene = newScene();
    const { result } = renderHook(() => useSymmetry(scene, PAGE));
    toggle(result);
    act(() => drawPrefs().set('view.symmetry.axis', 'horizontal'));
    expect(groups(scene)).toHaveLength(1);
    expect(symmetryOf(scene as never, groups(scene)[0]!.id)?.spec).toMatchObject({ kind: 'mirror', angle: HORIZONTAL_AXIS });
  });
});
