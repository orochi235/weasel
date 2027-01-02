/** How the scene walk's level of detail, output grid and copies agree on what one node draws. */
import { describe, expect, it } from 'vitest';
import { translate, type Affine } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { View } from 'core/viewport/view';
import { buildSceneTree, type HierarchicalAdapter } from './buildSceneTree';
import type { LodWalk } from '../lod/lodWalk';
import { overChildren } from './overChildren';

type Pose = { x: number; y: number; width: number; height: number };
type TNode = {
  id: string; layer: string; kind: string; parent: string | null; pose: Pose;
  clipFromPose?: (p: Pose) => { kind: 'rect'; x: number; y: number; width: number; height: number };
  copiesFromPose?: () => readonly Affine[];
};

const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function adapterOf(nodes: TNode[], layers: { id: string; visible: boolean }[]): HierarchicalAdapter<TNode, Pose> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return {
    getLayers: () => layers,
    getNode: (id) => byId.get(id),
    getChildren: (parent) => nodes.filter((n) => n.parent === parent).map((n) => n.id),
    getPose: (id) => byId.get(id)!.pose,
  };
}

/** A walk that shows `rung` for `id`, skipping its children for anything but `full`, and records each pose asked. */
function lodFor(id: string, rung: string): LodWalk<TNode, Pose> & { asked: Pose[] } {
  const asked: Pose[] = [];
  return {
    asked,
    pick: (node, pose) => {
      if (node.id !== id) return null;
      asked.push(pose);
      return { rung, skip: rung !== 'full' };
    },
    end: () => {},
  };
}

/** Every painted label with the translation and clips above it. */
function painted(cmds: readonly DrawCommand[]): Array<{ label: string; dx: number; clip?: unknown }> {
  const out: Array<{ label: string; dx: number; clip?: unknown }> = [];
  const walk = (c: DrawCommand, dx: number, clip: unknown): void => {
    if (c.kind === 'group') {
      for (const child of c.children) walk(child, dx + (c.transform ? c.transform[6]! : 0), c.clip ?? clip);
    } else if (c.kind === 'path') {
      out.push({ label: (c.fill?.paint as { color: string }).color, dx, ...(clip ? { clip } : {}) });
    }
  };
  for (const c of cmds) walk(c, 0, undefined);
  return out;
}

const drawOne = (node: TNode, pose: Pose, _v: View, rung?: string): DrawCommand[] => [
  { kind: 'path', path: { kind: 'rect', ...pose }, fill: { paint: { kind: 'solid', color: rung ? `${node.id}:${rung}` : node.id } } },
];

const box: Pose = { x: 0, y: 0, width: 10, height: 10 };
const snap = (_n: TNode, p: Pose): Pose => ({ ...p, x: Math.round(p.x / 4) * 4 });

describe('the pose a node draws at', () => {
  it('builds its clip from where it is drawn, not from its unsnapped pose', () => {
    const nodes: TNode[] = [
      { id: 'frame', layer: 'a', kind: 'group', parent: null, pose: { ...box, x: 1.5 }, clipFromPose: (p) => ({ kind: 'rect', ...p }) },
      { id: 'leaf', layer: 'a', kind: 'mark', parent: 'frame', pose: box },
    ];
    const out = buildSceneTree(adapterOf(nodes, [{ id: 'a', visible: true }]), drawOne, VIEW, { drawnPose: snap });
    expect(painted(out).find((p) => p.label === 'leaf')?.clip).toEqual({ kind: 'rect', ...box, x: 0 });
  });

  it('picks its rung at the pose it is drawn at', () => {
    const nodes: TNode[] = [{ id: 'n', layer: 'a', kind: 'mark', parent: null, pose: { ...box, x: 1.5 } }];
    const lod = lodFor('n', 'full');
    buildSceneTree(adapterOf(nodes, [{ id: 'a', visible: true }]), drawOne, VIEW, { drawnPose: snap, camera: VIEW, lod });
    expect(lod.asked).toEqual([{ ...box, x: 0 }]);
  });
});

describe('a rung that skips children', () => {
  it('does not hide the children of a group on a hidden layer, which draws no stand-in', () => {
    const nodes: TNode[] = [
      { id: 'g', layer: 'off', kind: 'group', parent: null, pose: box },
      { id: 'leaf', layer: 'a', kind: 'mark', parent: 'g', pose: box },
    ];
    for (const rung of ['box', 'none']) {
      const out = buildSceneTree(adapterOf(nodes, [{ id: 'off', visible: false }, { id: 'a', visible: true }]), drawOne, VIEW,
        { camera: VIEW, lod: lodFor('g', rung) });
      expect(painted(out).map((p) => p.label)).toEqual(['leaf']);
    }
  });

  it('draws its stand-in under every copy the group makes', () => {
    const nodes: TNode[] = [
      { id: 'g', layer: 'a', kind: 'group', parent: null, pose: box, copiesFromPose: () => [translate(100, 0), translate(200, 0)] },
      { id: 'leaf', layer: 'a', kind: 'mark', parent: 'g', pose: box },
    ];
    const out = buildSceneTree(adapterOf(nodes, [{ id: 'a', visible: true }]), drawOne, VIEW,
      { camera: VIEW, lod: lodFor('g', 'box') });
    expect(painted(out)).toEqual([{ label: 'g:box', dx: 0 }, { label: 'g:box', dx: 100 }, { label: 'g:box', dx: 200 }]);
  });

  it('draws the children it keeps over itself, in each copy, as part of its node', () => {
    const nodes: TNode[] = [
      { id: 'g', layer: 'a', kind: 'group', parent: null, pose: box, copiesFromPose: () => [translate(100, 0)] },
      { id: 'title', layer: 'a', kind: 'mark', parent: 'g', pose: box },
      { id: 'leaf', layer: 'a', kind: 'mark', parent: 'g', pose: box },
      { id: 'moved', layer: 'a', kind: 'mark', parent: null, pose: box },
    ];
    const lod: LodWalk<TNode, Pose> = {
      pick: (node) => (node.id === 'g' ? { rung: 'header', skip: true, keeps: () => ['title', 'moved', 'gone'] } : null), end: () => {},
    };
    const ids = new Map(nodes.map((n, i) => [n.id, i + 1]));
    const adapter = { ...adapterOf(nodes, [{ id: 'a', visible: true }]), pickIdOf: (id: string) => ids.get(id) };
    const out = buildSceneTree(adapter, (node, pose, view, rung) => {
      const body = drawOne(node, pose, view, rung);
      return rung === 'header' ? [...body, overChildren(drawOne(node, pose, view, 'label'))] : body;
    }, VIEW, { camera: VIEW, lod });
    expect(painted(out)).toEqual([
      { label: 'g:header', dx: 0 }, { label: 'title', dx: 0 }, { label: 'g:header', dx: 100 }, { label: 'title', dx: 100 },
      { label: 'g:label', dx: 100 }, { label: 'g:label', dx: 0 }, { label: 'moved', dx: 0 },
    ]);
    const named = JSON.stringify(out).match(/"pickId":\d+/g);
    expect(new Set(named)).toEqual(new Set(['"pickId":1', '"pickId":4']));
  });

  it('is not culled by the bounds of the full paint it replaces', () => {
    const nodes: TNode[] = [{ id: 'g', layer: 'a', kind: 'group', parent: null, pose: box }];
    const culled = () => true;
    const out = buildSceneTree(adapterOf(nodes, [{ id: 'a', visible: true }]), drawOne, VIEW,
      { culled, camera: VIEW, lod: lodFor('g', 'box') });
    expect(painted(out).map((p) => p.label)).toEqual(['g:box']);
    const full = buildSceneTree(adapterOf(nodes, [{ id: 'a', visible: true }]), drawOne, VIEW, { culled });
    expect(painted(full)).toEqual([]);
  });
});

it.each([false, true])('records only the destination over-children paint during a fade (oldOnTop=%s)', (oldOnTop) => {
  const nodes: TNode[] = [
    { id: 'g', layer: 'a', kind: 'group', parent: null, pose: box },
    { id: 'leaf', layer: 'a', kind: 'mark', parent: 'g', pose: box },
  ];
  const records: string[] = [];
  const lod: LodWalk<TNode, Pose> = {
    pick: (node) => node.id === 'g'
      ? { rung: 'full', skip: false, fade: { from: { rung: 'summary', skip: true, keeps: () => ['leaf'] }, t: 0.5, oldOnTop } }
      : null,
    paintedOver: (id) => records.push(id),
    end: () => {},
  };
  buildSceneTree(adapterOf(nodes, [{ id: 'a', visible: true }]), (node, pose, view, rung) => {
    const commands = drawOne(node, pose, view, rung);
    return rung === 'summary' || node.id === 'leaf' ? [overChildren(commands)] : commands;
  }, VIEW, { lod });
  expect(records).toEqual(['leaf']);
});
it('paints a full stand-in whose copy cannot be judged at the source pose', () => {
  const nodes: TNode[] = [
    { id: 'g', layer: 'a', kind: 'group', parent: null, pose: { ...box, x: 100 }, copiesFromPose: () => [translate(-100, 0)] },
  ];
  const lod = lodFor('g', 'full');
  lod.pick = () => ({ rung: 'full', skip: true });
  const commands = buildSceneTree(adapterOf(nodes, [{ id: 'a', visible: true }]), drawOne, VIEW, {
    lod, culled: (_node, pose) => pose.x >= 100,
  });
  expect(painted(commands)).toContainEqual({ label: 'g:full', dx: -100 });
});
it.each([false, true])('leaves kept proposals and their descendants out of ID paint during fade %s', (fading) => {
  const nodes: TNode[] = [
    { id: 'g', layer: 'a', kind: 'group', parent: null, pose: box },
    { id: 'proposal', layer: 'a', kind: 'group', parent: 'g', pose: box },
    { id: 'child', layer: 'a', kind: 'mark', parent: 'proposal', pose: box },
  ];
  const adapter = adapterOf(nodes, [{ id: 'a', visible: true }]);
  adapter.pickIdOf = (id) => id === 'proposal' ? undefined : id === 'g' ? 1 : 2;
  const lod = lodFor('g', 'box');
  lod.pick = (node) => node.id !== 'g' ? null : {
    rung: 'box', skip: true, keeps: (_node, children) => children,
    ...(fading ? { fade: { from: { rung: 'full', skip: false }, t: 0.5 } } : {}),
  };
  const commands = buildSceneTree(adapter, drawOne, VIEW, { lod });
  const ids: unknown[] = [];
  const collect = (list: readonly DrawCommand[], parent?: number): void => {
    for (const command of list) {
      if (command.kind === 'group') collect(command.children, command.pickId ?? parent);
      else if (command.kind === 'path' && (command.fill?.paint as { color: string }).color !== 'g:box'
        && (command.fill?.paint as { color: string }).color !== 'g:full') ids.push(parent);
    }
  };
  collect(commands);
  expect(ids.length).toBeGreaterThan(0);
  expect(ids.every((id) => id === undefined)).toBe(true);
});

it('paints a stand-in copy’s badge before the next copy’s body', () => {
  const nodes: TNode[] = [
    { id: 'g', layer: 'a', kind: 'group', parent: null, pose: box, copiesFromPose: () => [translate(2, 0), translate(4, 0)] },
  ];
  const out = buildSceneTree(adapterOf(nodes, [{ id: 'a', visible: true }]), (node, pose, view, rung) =>
    [...drawOne(node, pose, view, rung), overChildren(drawOne(node, pose, view, 'badge'))],
  VIEW, { lod: lodFor('g', 'box') });
  expect(painted(out).filter(({ dx }) => dx !== 0)).toEqual([
    { label: 'g:box', dx: 2 }, { label: 'g:badge', dx: 2 },
    { label: 'g:box', dx: 4 }, { label: 'g:badge', dx: 4 },
  ]);
});
