import { createMenuHost } from '@weasel-js/routing';
import { pref } from '@weasel-js/prefs-schema';
import { describe, expect, it, vi } from 'vitest';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composeFrame';
import { createScene } from 'core/scene/scene';
import { contextMenuAction, keyboardAnchor, menuHitFor, openContextMenu } from './contextMenu';

function deps(over: Record<string, unknown> = {}) {
  const selected: string[] = ['a'];
  return {
    menuHost: { open: vi.fn(() => true) },
    selection: { get: () => selected, set: vi.fn((ids: string[]) => { selected.splice(0, selected.length, ...ids); }) },
    hitAt: vi.fn(() => ({ bodyTarget: 'unselected-body', bodyKind: 'rect', id: 'b' })),
    kindOfNode: (id: string) => (id === 'a' ? 'text' : 'rect'),
    worldToClient: (x: number, y: number) => ({ x: x + 1000, y: y + 1000 }),
    scene: { get: (id: string) => ({ id, kind: id === 'a' ? 'text' : 'rect' }) },
    ...over,
  } as never;
}

describe('openContextMenu', () => {
  it('selects an unselected body first, then opens for the hit', () => {
    const d = deps() as { menuHost: { open: ReturnType<typeof vi.fn> }; selection: { set: ReturnType<typeof vi.fn> } };
    openContextMenu(d as never, { world: { x: 5, y: 6 }, clientX: 50, clientY: 60 });
    expect(d.selection.set).toHaveBeenCalledWith(['b']);
    expect(d.menuHost.open).toHaveBeenCalledWith({
      hit: { bodyTarget: 'selected-body', bodyKind: 'rect' },
      client: { x: 50, y: 60 }, world: { x: 5, y: 6 }, source: 'pointer',
    });
  });
  it('leaves the selection alone on empty canvas', () => {
    const d = deps() as { selection: { set: ReturnType<typeof vi.fn> } };
    (d as unknown as { hitAt: ReturnType<typeof vi.fn> }).hitAt.mockReturnValue({ bodyTarget: 'empty' });
    openContextMenu(d as never, { world: { x: 5, y: 6 }, clientX: 50, clientY: 60 });
    expect(d.selection.set).not.toHaveBeenCalled();
  });
  it('opens from the keyboard at the selection, highlighted', () => {
    const d = deps() as { menuHost: { open: ReturnType<typeof vi.fn> } };
    const centerOf = vi.fn(() => ({ x: 10, y: 20 }));
    openContextMenu(d as never, undefined, centerOf);
    expect(d.menuHost.open).toHaveBeenCalledWith(expect.objectContaining({
      hit: { bodyTarget: 'selected-body', bodyKind: 'text' },
      client: { x: 1010, y: 1020 }, world: { x: 10, y: 20 }, source: 'keyboard',
    }));
  });
  it('puts the selection back when no menu opens for the right-click', () => {
    const d = deps() as { menuHost: { open: ReturnType<typeof vi.fn> }; selection: { get: () => string[] } };
    d.menuHost.open.mockReturnValue(false);
    expect(openContextMenu(d as never, { world: { x: 5, y: 6 }, clientX: 50, clientY: 60 })).toBe(false);
    expect(d.selection.get()).toEqual(['a']);
  });
  it('does nothing without a menu host', () => {
    expect(openContextMenu(deps({ menuHost: undefined }) as never, { world: { x: 0, y: 0 }, clientX: 0, clientY: 0 })).toBe(false);
  });

});

describe('menuHitFor on a selection', () => {
  const kinds: Record<string, string> = { a: 'text', b: 'rect', c: 'text' };
  const on = (selected: string[], clicked: string) => ({
    selection: { get: () => selected },
    hitAt: () => ({ bodyTarget: 'selected-body', bodyKind: kinds[clicked], id: clicked }),
    kindOfNode: (id: string) => kinds[id],
  }) as never;
  it('gives a right-click on a selected shape the kind the keyboard gives the selection', () => {
    for (const [selected, clicked] of [[['a', 'b'], 'a'], [['a', 'c'], 'c'], [['b'], 'b']] as const) {
      const d = on([...selected], clicked);
      expect(menuHitFor(d, { x: 0, y: 0 }).hit).toEqual(menuHitFor(d).hit);
    }
  });
  it('names the kind every selected shape shares, and none for a mixed selection', () => {
    expect(menuHitFor(on(['a', 'c'], 'a')).hit.bodyKind).toBe('text');
    expect(menuHitFor(on(['a', 'b'], 'a'), { x: 0, y: 0 }).hit.bodyKind).toBeUndefined();
  });
});

describe('keyboardAnchor', () => {
  it('is the center of the selection bounds', () => {
    const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', data: {}, layer: 'main', pose: { x: 10, y: 20, width: 100, height: 40 } });
    expect(keyboardAnchor({ scene, selection: { get: () => [id] } } as never)).toEqual({ x: 60, y: 40 });
  });
  it('is the center of the view with nothing selected', () => {
    const view = { get: () => ({ x: 100, y: 50, scale: { x: 2, y: 2 } }), hostSize: () => ({ width: 400, height: 200 }) };
    expect(keyboardAnchor({ selection: { get: () => [] }, view } as never)).toEqual({ x: 200, y: 100 });
  });
});

describe('menuHitFor', () => {
  it('names no body for a pointer hit when no classifier is wired', () => {
    expect(menuHitFor({ selection: { get: () => ['a'] } } as never, { x: 1, y: 2 })).toEqual({ hit: {} });
  });
  it('names the classified node to select when it is not yet selected', () => {
    const hitAt = () => ({ bodyTarget: 'unselected-body', bodyKind: 'rect', id: 'b' });
    expect(menuHitFor({ hitAt } as never, { x: 1, y: 2 })).toEqual({
      hit: { bodyTarget: 'selected-body', bodyKind: 'rect' }, select: 'b',
    });
  });
  it('keeps an unselected hit unselected when the classifier names no node to select', () => {
    const hitAt = () => ({ bodyTarget: 'unselected-body', bodyKind: 'rect' });
    expect(menuHitFor({ hitAt } as never, { x: 1, y: 2 })).toEqual({
      hit: { bodyTarget: 'unselected-body', bodyKind: 'rect' },
    });
  });
});

describe('openContextMenu on a group', () => {
  it('selects the group when the right-click lands on an unselected member', () => {
    const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const g = scene.add({ kind: 'group', data: {}, layer: 'main', pose: { x: 0, y: 0, width: 50, height: 50 } });
    const m = scene.add({ kind: 'mark', data: {}, layer: 'main', parent: g, pose: { x: 0, y: 0, width: 10, height: 10 } });
    const d = deps({ scene, hitAt: () => ({ bodyTarget: 'unselected-body', bodyKind: 'rect', id: m }) }) as {
      selection: { set: ReturnType<typeof vi.fn> };
    };
    openContextMenu(d as never, { world: { x: 5, y: 5 }, clientX: 50, clientY: 60 });
    expect(d.selection.set).toHaveBeenCalledWith([g]);
  });
});

describe('openContextMenu on a member of a group', () => {
  it("opens the group's menu, not the member's", () => {
    const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const g = scene.add({ kind: 'group', data: {}, layer: 'main', pose: { x: 0, y: 0, width: 50, height: 50 } });
    const m = scene.add({ kind: 'mark', data: {}, layer: 'main', parent: g, pose: { x: 0, y: 0, width: 10, height: 10 } });
    const d = deps({
      scene,
      hitAt: () => ({ bodyTarget: 'unselected-body', bodyKind: 'rect', id: m }),
      kindOfNode: (id: string) => (id === g ? 'group' : 'rect'),
    }) as { menuHost: { open: ReturnType<typeof vi.fn> } };
    openContextMenu(d as never, { world: { x: 5, y: 5 }, clientX: 50, clientY: 60 });
    expect(d.menuHost.open).toHaveBeenCalledWith(expect.objectContaining({
      hit: { bodyTarget: 'selected-body', bodyKind: 'group' },
    }));
  });
});

it('keeps a mixed selection when right-clicking a selected group member', () => {
  const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
  const pose = { x: 0, y: 0, width: 10, height: 10 };
  const g = scene.add({ kind: 'group', data: {}, layer: 'main', pose });
  const m = scene.add({ kind: 'mark', data: {}, layer: 'main', pose, parent: g });
  const d = deps({
    scene,
    selection: { get: () => [g, 'b'] },
    hitAt: () => ({ bodyTarget: 'unselected-body', bodyKind: 'rect', id: m }),
    kindOfNode: (id: string) => id === g ? 'group' : 'rect',
  });
  expect(menuHitFor(d, { x: 5, y: 5 })).toEqual({ hit: { bodyTarget: 'selected-body', bodyKind: undefined } });
});

it('preflights a keyboard menu at the view center', () => {
  const view = { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), hostSize: () => ({ width: 100, height: 80 }) };
  const d = deps({
    selection: { get: () => [] },
    view,
    menuHost: { has: ({ world }: { world?: { x: number; y: number } }) => world?.x === 50 && world.y === 40 },
  });
  expect(contextMenuAction.enabled?.(d)).toBe(true);
});


it.each([true, false])('preflights a menu whose rows depend on the proposed selection (%s)', (show) => {
  let selected: string[] = [];
  const menuHost = createMenuHost({
    actions: () => [{ id: 'cut', label: 'Cut', invoker: { timing: 'immediate', run: () => {} } }],
    depsFor: () => undefined,
    trigger: () => true,
    activeTool: () => null,
    values: () => show && selected.length > 0,
  });
  menuHost.define({
    id: 'shape',
    when: { bodyTarget: 'selected-body' },
    menu: pref.group('', { cut: pref.action('cut', { showIf: { path: 'on', is: true } }) }),
  });
  const d = deps({ menuHost, selection: { get: () => selected, set: (ids: string[]) => { selected = ids; } } });
  const world = { x: 5, y: 6 };
  expect(contextMenuAction.enabled?.(d, world)).toBe(true);
  expect(selected).toEqual([]);
  expect(openContextMenu(d, { world, clientX: 50, clientY: 60 })).toBe(show);
  expect(selected).toEqual(show ? ['b'] : []);
});
