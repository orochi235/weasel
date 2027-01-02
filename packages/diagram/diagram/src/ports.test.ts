import { describe, it, expect } from 'vitest';
import { createScene, RECT_POSE_DESCRIPTOR, RIGID_POSE_COMPOSITION, type PoseDescriptor, type RectPose } from '@weasel-js/core';
import { COMPASS, DEFAULT_PORTS, facing, portOf, portSitesOf, portsOf } from './ports';
import { poseFrameOf, transformPoint } from '@weasel-js/geom';
import { bodyAt } from './connectTargets';
import { resolveEnd } from './edge';
import { sceneParticipants } from './portLayer';
import { createDiagramNodes } from './trait';
import type { DiagramNodeLike } from './trait';

interface Rect { x: number; y: number; width: number; height: number; rotation?: number }

const node = (data: unknown, id = 'n1'): DiagramNodeLike => ({ id, kind: 'mark', data });

/** 100 wide, 40 tall, at the origin. */
const POSE: Rect = { x: 0, y: 0, width: 100, height: 40 };

/** Rounded so a rotation's floating-point dust doesn't dominate a comparison.
 *  `|| 0` collapses the `-0` a rotation through pi/2 leaves behind. */
const round = (v: number): number => Math.round(v * 1e6) / 1e6 || 0;
const at = (p: { x: number; y: number }) => ({ x: round(p.x), y: round(p.y) });

describe('portsOf', () => {
  it('gives a node that says nothing at all no ports', () => {
    expect(portsOf(node({}), POSE)).toEqual([]);
  });

  it('gives a bare participant the four edge midpoints of its bounds', () => {
    const ports = portsOf(node({ diagram: {} }), POSE);
    expect(ports.map((p) => p.id)).toEqual(['n', 'e', 's', 'w']);
    expect(ports.map((p) => p.point)).toEqual([
      { x: 50, y: 0 },
      { x: 100, y: 20 },
      { x: 50, y: 40 },
      { x: 0, y: 20 },
    ]);
  });

  it('points each default port away from the node', () => {
    const ports = portsOf(node({ diagram: {} }), POSE);
    expect(ports.map((p) => p.normal)).toEqual([
      { x: 0, y: -1 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
    ]);
  });

  it('names the node each port belongs to', () => {
    expect(portsOf(node({ diagram: {} }, 'step-3'), POSE)[0]!.nodeId).toBe('step-3');
  });

  it('places a declared anchor at its fraction of the bounds', () => {
    const ports = portsOf(node({ diagram: { ports: [{ id: 'in', at: { u: 0.25, v: 1 } }] } }), POSE);
    expect(ports[0]!.point).toEqual({ x: 25, y: 40 });
  });

  it('offsets by the bounds origin rather than assuming the origin', () => {
    const ports = portsOf(node({ diagram: {} }), { x: 200, y: 300, width: 100, height: 40 });
    expect(ports[0]!.point).toEqual({ x: 250, y: 300 });
  });

  it('gives a corner anchor the diagonal, whatever the aspect ratio', () => {
    const ports = portsOf(node({ diagram: { ports: [{ id: 'c', at: COMPASS.se }] } }), POSE);
    const half = Math.SQRT1_2;
    expect(at(ports[0]!.normal!)).toEqual({ x: round(half), y: round(half) });
  });

  it('gives a port at the dead center no direction', () => {
    const ports = portsOf(node({ diagram: { ports: [{ id: 'mid', at: { u: 0.5, v: 0.5 } }] } }), POSE);
    expect(ports[0]!.normal).toBeNull();
  });

  it('honors an explicit normal over the one the anchor implies', () => {
    const ports = portsOf(
      node({ diagram: { ports: [{ id: 'up', at: COMPASS.s, normal: { x: 0, y: -1 } }] } }),
      POSE,
    );
    expect(ports[0]!.normal).toEqual({ x: 0, y: -1 });
  });

  it('carries a port type through untouched', () => {
    const ports = portsOf(node({ diagram: { ports: [{ id: 'in', at: COMPASS.w, type: 'data' }] } }), POSE);
    expect(ports[0]!.type).toBe('data');
  });

  it('leaves the type key off a port that declared none', () => {
    expect('type' in portsOf(node({ diagram: {} }), POSE)[0]!).toBe(false);
  });
});

describe('portsOf — rotation', () => {
  /** A quarter turn about the center of a 100x40 box at the origin. */
  const TURNED: Rect = { ...POSE, rotation: Math.PI / 2 };

  it('carries a port around with the node', () => {
    const ports = portsOf(node({ diagram: {} }), TURNED);
    // 'n' sits at (50, 0); a quarter turn about (50, 20) puts it at (70, 20).
    expect(at(ports[0]!.point)).toEqual({ x: 70, y: 20 });
  });

  it('turns the normal about the origin, not about the node', () => {
    const ports = portsOf(node({ diagram: {} }), TURNED);
    expect(at(ports[0]!.normal!)).toEqual({ x: 1, y: 0 });
  });

  it('leaves a null normal null', () => {
    const ports = portsOf(node({ diagram: { ports: [{ id: 'mid', at: { u: 0.5, v: 0.5 } }] } }), TURNED);
    expect(ports[0]!.normal).toBeNull();
  });
});

describe('portsOf — the geometry seam', () => {
  it('reads bounds through the descriptor it is given', () => {
    const ports = portsOf(node({ diagram: {} }), POSE, {
      poseDescriptor: RECT_POSE_DESCRIPTOR as PoseDescriptor<Rect>,
    });
    expect(ports[0]!.point).toEqual({ x: 50, y: 0 });
  });

  // `RECT_POSE_DESCRIPTOR` writes a rotation through `withRotation`, so it has
  // to read one back through `getRotation`. While it did not, a node wired to
  // it painted rotated and put its ports on the unrotated compass points.
  it('turns the ports when the descriptor reports a rotation', () => {
    const turned: Rect = { ...POSE, rotation: Math.PI / 2 };
    const ports = portsOf(node({ diagram: {} }), turned, {
      poseDescriptor: RECT_POSE_DESCRIPTOR as PoseDescriptor<Rect>,
    });
    expect(at(ports[0]!.point)).toEqual({ x: 70, y: 20 });
  });
});

describe('portsOf — the reader seam', () => {
  const byKind = createDiagramNodes([
    { name: 'step', matches: (d) => (d as { kind?: string })?.kind === 'step', trait: {} },
    {
      name: 'stage',
      matches: (d) => (d as { kind?: string })?.kind === 'stage',
      trait: () => ({ ports: [{ id: 'out', at: COMPASS.e }] }),
    },
  ]);

  it('gives every node of a declared kind the trait, unstamped', () => {
    const ports = portsOf(node({ kind: 'step' }), POSE, { read: byKind });
    expect(ports.map((p) => p.id)).toEqual(['n', 'e', 's', 'w']);
  });

  it('calls a per-node trait with the node data', () => {
    const ports = portsOf(node({ kind: 'stage' }), POSE, { read: byKind });
    expect(ports.map((p) => p.id)).toEqual(['out']);
  });

  it("lets one node's own trait override what its kind says", () => {
    const ports = portsOf(node({ kind: 'step', diagram: { ports: [] } }), POSE, { read: byKind });
    expect(ports).toEqual([]);
  });

  it('leaves a node of no declared kind out of the diagram', () => {
    expect(portsOf(node({ kind: 'note' }), POSE, { read: byKind })).toEqual([]);
  });

  it('refuses two entries under one name', () => {
    expect(() => createDiagramNodes([
      { name: 'step', matches: () => true, trait: {} },
      { name: 'step', matches: () => true, trait: {} },
    ])).toThrow(/duplicate entry name/);
  });
});

describe('portOf', () => {
  it('finds one port by id', () => {
    expect(portOf(node({ diagram: {} }), POSE, 'e')!.point).toEqual({ x: 100, y: 20 });
  });

  it('answers undefined for a port the node does not have', () => {
    expect(portOf(node({ diagram: {} }), POSE, 'nope')).toBeUndefined();
  });
});

describe('portSitesOf', () => {
  const exit = node({ diagram: { ports: [{ id: 'no', at: COMPASS.s, normal: { x: 1, y: 0 }, sites: [COMPASS.n] }] } });

  it('puts the port at its anchor first, then at each other place it may sit', () => {
    expect(portSitesOf(exit, POSE, 'no').map((p) => p.point)).toEqual([{ x: 50, y: 40 }, { x: 50, y: 0 }]);
  });

  it('keeps a declared facing at the anchor and faces a site away from the center', () => {
    expect(portSitesOf(exit, POSE, 'no').map((p) => p.normal)).toEqual([{ x: 1, y: 0 }, { x: 0, y: -1 }]);
  });

  it('shows the port at its anchor everywhere else', () => {
    expect(portsOf(exit, POSE).map((p) => p.point)).toEqual([{ x: 50, y: 40 }]);
  });

  it('is empty for a port the node does not have', () => {
    expect(portSitesOf(exit, POSE, 'nope')).toEqual([]);
  });
});

describe('DEFAULT_PORTS', () => {
  it('is frozen — it is shared by every node that declares nothing', () => {
    expect(Object.isFrozen(DEFAULT_PORTS)).toBe(true);
  });
});

it.each([1, 1e6])('ranks port alignment before distance at scale %s', (scale) => {
  const aligned = { point: { x: -1000 * scale, y: 0 }, normal: { x: 1, y: 0 } };
  const close = { point: { x: -100 * scale, y: 0 }, normal: { x: 0.9995, y: Math.sqrt(1 - 0.9995 ** 2) } };
  expect(facing([close, aligned], { x: 0, y: 0 })).toBe(aligned);
  const tied = { ...close, normal: aligned.normal };
  expect(facing([aligned, tied], { x: 0, y: 0 })).toBe(tied);
});

it('puts a mirrored port on the painted side and faces it outward', () => {
  const pose = { ...POSE, transform: [-1, 0, 0, 1] as const };
  expect(portOf(node({ diagram: {} }), pose, 'e')).toMatchObject({
    point: { x: 0, y: 20 }, normal: { x: -1, y: 0 },
  });
});

it.each([0.4, -1.1])('shares the painted frame between nested ports, body hits, and routing at turn %s', (rotation) => {
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION,
  });
  const parent = scene.add({
    kind: 'group', layer: 'main', data: {}, pose: { x: 80, y: 60, width: 80, height: 60, rotation, transform: [-2, 0, 0.4, 0.75] },
  });
  const id = scene.add({ kind: 'mark', layer: 'main', parent, pose: { ...POSE, rotation: 0.3 }, data: { diagram: {} } });
  const participants = sceneParticipants(scene);
  const part = [...participants()].find(({ node }) => node.id === id)!;
  const b = part.pose;
  const map = poseFrameOf(b)!;
  const halfway = b.y + b.height / 2;
  const [x, y] = transformPoint(map, b.x + b.width, halfway);
  const [insideX, insideY] = transformPoint(map, b.x + b.width - 1, halfway);
  const [outsideX, outsideY] = transformPoint(map, b.x + b.width + 1, halfway);
  const port = portOf(part.node, b, 'e')!;
  expect(port.point.x).toBeCloseTo(x);
  expect(port.point.y).toBeCloseTo(y);
  expect(Math.hypot(port.normal!.x, port.normal!.y)).toBeCloseTo(1);
  expect(port.normal!.x * (outsideX - x) + port.normal!.y * (outsideY - y)).toBeGreaterThan(0);
  expect(bodyAt(participants, { x: insideX, y: insideY })?.end.nodeId).toBe(id);
  expect(bodyAt(participants, { x: outsideX, y: outsideY })).toBeNull();
  expect(resolveEnd({ port: 'e' }, { node: scene.get(id)!, pose: b, path: null }, { x, y }, {}, () => [])).toEqual(port);
});
