import { createPageRun, createScene, onePage, placedPagesOf, replacePages, type RectPose } from '@weasel-js/core';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { isSymmetryGroup, symmetryGroupSpec, symmetryOf, symmetryRegistry } from './group';
import { HORIZONTAL_AXIS, VERTICAL_AXIS, type SymmetrySpec } from './kinds';
import { useSymmetrySession, type SymmetrySessionPage } from './useSymmetrySession';

const PAGE = { width: 600, height: 800 };
const MIRROR: Pick<SymmetrySpec, 'kind' | 'angle'> = { kind: 'mirror', angle: VERTICAL_AXIS };

const newScene = () => createScene<unknown, 'default', RectPose>({ systemLayers: [{ id: 'default' }], registry: symmetryRegistry });
type TestScene = ReturnType<typeof newScene>;
const groups = (scene: TestScene) => scene.renderOrderNodes().filter((n) => isSymmetryGroup(scene as never, n.id));

function session(scene: TestScene, page: SymmetrySessionPage = PAGE, spec = MIRROR) {
  return renderHook(({ s }) => useSymmetrySession(scene as never, s, page), { initialProps: { s: spec } });
}
type Hook = ReturnType<typeof session>['result'];
const toggle = (r: Hook) => act(() => r.current.toggle());
const insertInto = (r: Hook) => r.current.controller.contribution.deps!.insertInto!(() => undefined)!.get();

describe('useSymmetrySession', () => {
  it('starts off, drawing into nothing', () => {
    const scene = newScene();
    const { result } = session(scene);
    expect(result.current.held).toBeNull();
    expect(groups(scene)).toHaveLength(0);
    expect(insertInto(result)).toBeNull();
  });

  it('turns on into a group at the page center, of the spec it is given', () => {
    const scene = newScene();
    const { result } = session(scene, PAGE, { kind: 'both', angle: HORIZONTAL_AXIS });
    toggle(result);
    const [group] = groups(scene);
    expect(result.current.held).toBe(group!.id);
    expect(insertInto(result)).toBe(group!.id);
    expect(symmetryOf(scene as never, group!.id)).toMatchObject({ center: { x: 300, y: 400 }, spec: { kind: 'both', angle: HORIZONTAL_AXIS } });
  });

  it('holds a given group, or turns off for none or an id that is no symmetry group, making nothing', () => {
    const scene = newScene();
    const { result } = session(scene);
    toggle(result);
    const [group] = groups(scene);
    toggle(result);
    act(() => result.current.hold(group!.id));
    expect([result.current.held, insertInto(result)]).toEqual([group!.id, group!.id]);
    act(() => result.current.hold('nothing' as never));
    expect(result.current.held).toBeNull();
    act(() => result.current.hold(group!.id));
    act(() => result.current.hold(null));
    expect([result.current.held, groups(scene)]).toEqual([null, [group]]);
  });

  it('starts off again in a new session', () => {
    const scene = newScene();
    const first = session(scene);
    toggle(first.result);
    first.unmount();
    const { result } = session(scene);
    expect(result.current.held).toBeNull();
    expect(insertInto(result)).toBeNull();
  });

  it('turns the group it holds when the spec changes, rather than making another', () => {
    const scene = newScene();
    const { result, rerender } = session(scene);
    toggle(result);
    rerender({ s: { kind: 'mirror', angle: HORIZONTAL_AXIS } });
    expect(groups(scene)).toHaveLength(1);
    expect(symmetryOf(scene as never, groups(scene)[0]!.id)?.spec).toMatchObject({ kind: 'mirror', angle: HORIZONTAL_AXIS });
  });

  it('draws into the group a reopened document already has', () => {
    const scene = newScene();
    const saved = scene.add(symmetryGroupSpec({ layer: 'default', center: { x: 10, y: 20 }, symmetry: { angle: VERTICAL_AXIS } }) as never);
    const { result } = session(scene);
    toggle(result);
    expect(groups(scene)).toHaveLength(1);
    expect(insertInto(result)).toBe(saved);
  });

  it('turns off, keeping the group but drawing into nothing', () => {
    const scene = newScene();
    const { result } = session(scene);
    toggle(result);
    toggle(result);
    expect(result.current.held).toBeNull();
    expect(insertInto(result)).toBeNull();
    expect(groups(scene)).toHaveLength(1);
  });

  it('makes the group on the given page, at its center, and finds it there again', () => {
    const scene = newScene();
    createPageRun(scene, [{ id: 'p1', ...PAGE }, { id: 'p2', ...PAGE }]);
    const p2 = placedPagesOf(scene)[1]!;
    const first = session(scene, p2);
    toggle(first.result);
    const [group] = groups(scene);
    expect(group!.parent).toBe('p2');
    expect(p2.x).not.toBe(0);
    expect(symmetryOf(scene as never, group!.id)?.center).toEqual({ x: p2.x + 300, y: p2.y + 400 });
    expect(scene.get(group!.id)!.pose).toMatchObject({ x: 300, y: 400 });
    first.unmount();
    const { result } = session(scene, p2);
    toggle(result);
    expect(groups(scene)).toHaveLength(1);
    expect(insertInto(result)).toBe(group!.id);
  });

  it('turns off when undo steps past its group\'s making, and stays off on redo', () => {
    const scene = newScene();
    const { result } = session(scene);
    toggle(result);
    const [made] = groups(scene);
    act(() => { scene.undo(); });
    expect(groups(scene)).toHaveLength(0);
    expect(result.current.held).toBeNull();
    expect(insertInto(result)).toBeNull();
    act(() => { scene.redo(); });
    expect(result.current.held).toBeNull();
    toggle(result);
    expect(groups(scene)).toHaveLength(1);
    expect(insertInto(result)).toBe(made!.id);
  });

  it('turns off when its group is deleted, and stays off when the delete is undone', () => {
    const scene = newScene();
    const { result } = session(scene);
    toggle(result);
    const [group] = groups(scene);
    act(() => { scene.batch('Delete', () => { scene.remove(group!.id); }); });
    expect(result.current.held).toBeNull();
    expect(insertInto(result)).toBeNull();
    act(() => { scene.undo(); });
    expect(result.current.held).toBeNull();
    expect(insertInto(result)).toBeNull();
  });

  it('turns off when the page its group is on is deleted', () => {
    const scene = newScene();
    createPageRun(scene, [{ id: 'p1', ...PAGE }, { id: 'p2', ...PAGE }]);
    const { result } = session(scene, placedPagesOf(scene)[0]!);
    toggle(result);
    act(() => { scene.batch('Delete page', () => { scene.remove('p1' as never); }); });
    expect(result.current.held).toBeNull();
    expect(groups(scene)).toHaveLength(0);
  });

  it('turns off when the pages are replaced, and stays off on undo', () => {
    const scene = newScene();
    createPageRun(scene, [{ id: 'page-1', ...PAGE }]);
    const { result } = session(scene, placedPagesOf(scene)[0]!);
    toggle(result);
    act(() => scene.batch('New document', () => replacePages(scene, onePage(PAGE))));
    expect(result.current.held).toBeNull();
    expect(groups(scene)).toHaveLength(0);
    act(() => { scene.undo(); });
    expect(groups(scene)).toHaveLength(1);
    expect(result.current.held).toBeNull();
  });
});

it('ends the session when the scene changes even if the same id exists', () => {
  const first = newScene();
  const second = newScene();
  const draft = { ...symmetryGroupSpec({ layer: 'default', center: { x: 0, y: 0 } }), id: 'saved' };
  first.add(draft as never);
  second.add(draft as never);
  const { result, rerender } = renderHook(({ scene }) => useSymmetrySession(scene as never, MIRROR, PAGE), { initialProps: { scene: first } });
  toggle(result);
  rerender({ scene: second });
  expect(result.current.held).toBeNull();
  expect(insertInto(result)).toBeNull();
});

it('activates a locked group without applying the session preference', () => {
  const scene = newScene();
  const id = scene.add({ ...symmetryGroupSpec({ layer: 'default', center: { x: 0, y: 0 }, symmetry: { angle: HORIZONTAL_AXIS } }), locked: true } as never);
  const { result } = session(scene);
  toggle(result);
  expect(result.current.held).toBe(id);
  expect(result.current.controller.read(id)?.spec.angle).toBe(HORIZONTAL_AXIS);
});

it('only synchronizes kind and angle and ignores equivalent preference objects', () => {
  const scene = newScene();
  const extent = { x: 1, y: 2, width: 3, height: 4 };
  const id = scene.add(symmetryGroupSpec({ layer: 'default', center: { x: 0, y: 0 }, symmetry: { angle: HORIZONTAL_AXIS, extent } }) as never);
  const { result, rerender } = session(scene, PAGE, { ...MIRROR, extent: { ...extent, width: 20 } } as SymmetrySpec);
  toggle(result);
  expect.soft(result.current.controller.read(id)?.spec.extent).toEqual(extent);
  act(() => result.current.controller.update(id, { spec: { angle: HORIZONTAL_AXIS } }));
  const steps = scene.history.undoDepth;
  rerender({ s: { ...MIRROR } });
  expect(result.current.controller.read(id)?.spec.angle).toBe(HORIZONTAL_AXIS);
  expect(scene.history.undoDepth).toBe(steps);
});
