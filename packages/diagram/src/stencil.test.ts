import { describe, expect, it, vi } from 'vitest';
import { createElement, type ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import {
  commitOps, createPageRun, createScene, IDENTITY_POSE_COMPOSITION, scenePoseFrame, type PoseComposition,
  type InsertDep, type RectPose,
} from '@weasel-js/core';
import { DepRegistryProvider, useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { NodeId, ActionDeps } from '@weasel-js/routing';
import { relayoutBodies, type RelayoutScene } from './bodyRelayout';
import { withDiagramRegistry } from './edge';
import { FLOWCHART_STENCILS, stencilInsertOps, stencilKind, type DiagramStencil } from './stencil';
import { DEFAULT_NODE_STYLE } from './fromData';
import { CONTAINER_STENCILS, lanesOf } from './containers/containerStencils';
import { useStencilInsert, useStencilTool, type StencilInsertOptions } from './stencilTool';
import { INSERT_DRAG_MODS } from '@weasel-js/editing';

const byId = (id: string) => FLOWCHART_STENCILS.find((s) => s.id === id)!;

function idMinter(prefix = 'n'): () => string {
  let n = 0;
  return () => `${prefix}${++n}`;
}

interface InsertedNode {
  id: string;
  kind: string;
  parent?: string | null;
  pose: RectPose;
  data: { diagram?: { outline?: unknown }; text?: string; fill?: { paint: { color: string } }; stroke?: { paint: { color: string }; width: number } };
}
const insertedNodes = (ops: { name: string; args: unknown }[]) =>
  ops.map((op) => {
    expect(op.name).toBe('insert');
    return (op.args as { node: InsertedNode }).node;
  });

describe('stencilInsertOps', () => {
  it('measures each row in the face it is drawn in', () => {
    const measure = vi.fn((text: string, s: { fontFamily?: string; fontSize?: number }) => ({ width: text.length, height: s.fontSize ?? 16 }));
    const font = { fontFamily: 'Inter', fontSize: 20 };
    const { ops } = stencilInsertOps(byId('process'), { x: 0, y: 0, width: 0, height: 0 }, { layer: 'main', newId: idMinter(), measure, font });
    expect(measure).toHaveBeenCalled();
    for (const [, s] of measure.mock.calls) expect(s).toMatchObject(font);
    const text = insertedNodes(ops as never)[1] as unknown as { data: { style: { fontFamily: string; fontSize: number } } };
    expect(text.data.style).toMatchObject(font);
  });

  it('turns a click on a diamond into a container at the stencil size plus one text row', () => {
    const diamond = byId('decision');
    expect(diamond.outline).toBe('diamond');
    const { id, ops } = stencilInsertOps(diamond, { x: 10, y: 20, width: 0, height: 0 }, { layer: 'main', newId: idMinter() });
    const [box, text, ...rest] = insertedNodes(ops as never);
    expect(rest).toEqual([]);
    expect(box!.id).toBe(id);
    expect(box!.kind).toBe('mark');
    expect(box!.data.diagram?.outline).toBe('diamond');
    expect(box!.pose.width).toBeGreaterThanOrEqual(diamond.size.width);
    expect(box!.pose.height).toBeGreaterThanOrEqual(diamond.size.height);
    expect(box!.pose.x + box!.pose.width / 2).toBe(10);
    expect(box!.pose.y + box!.pose.height / 2).toBe(20);
    expect(text!.kind).toBe('mark');
    expect(text!.parent).toBe(id);
    expect(text!.data.text).toBe('');
    expect((text!.data as { style?: { align?: string } }).style?.align).toBe('center');
  });

  it('measures its rows in the face it stores, so laying the body out again changes nothing', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
    const { id, ops } = stencilInsertOps(byId('process'), { x: 10, y: 20, width: 0, height: 0 }, { layer: 'main', newId: () => scene.mintId() });
    commitOps({ scene } as unknown as ActionDeps, ops, 'Insert Process');
    const data = () => scene.get(id as never)!.data;
    const before = data();
    relayoutBodies(scene as unknown as RelayoutScene, [id]);
    expect(data()).toBe(before);
  });

  it('keeps a dragged box where it was drawn', () => {
    const { ops } = stencilInsertOps(byId('process'), { x: 0, y: 0, width: 300, height: 200 }, { layer: 'main', newId: idMinter() });
    expect(insertedNodes(ops as never)[0]!.pose).toMatchObject({ x: 0, y: 0, width: 300, height: 200 });
  });

  it('centers a body its rows outgrow on the click', () => {
    const wide = { ...byId('process'), rows: [{ kind: 'label' as const, text: 'A title far wider than the stencil it is on' }] };
    const { ops } = stencilInsertOps(wide, { x: 10, y: 20, width: 0, height: 0 }, { layer: 'main', newId: idMinter() });
    const { x, y, width, height } = insertedNodes(ops as never)[0]!.pose;
    expect(width).toBeGreaterThan(wide.size.width);
    expect([x + width / 2, y + height / 2]).toEqual([10, 20]);
  });

  it('inserts as one undo entry', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
    const { id, ops } = stencilInsertOps(byId('decision'), { x: 10, y: 20, width: 0, height: 0 }, { layer: 'main', newId: () => scene.mintId() });
    commitOps({ scene } as unknown as ActionDeps, ops, 'Insert Decision');
    expect(scene.get(id as never)?.kind).toBe('mark');
    expect(scene.childrenOf(id as never)).toHaveLength(1);
    expect(scene.undo()).toBe(true);
    expect(scene.get(id as never)).toBeUndefined();
    expect([...scene.roots]).toEqual([]);
    expect(scene.canUndo()).toBe(false);
  });

  it('builds every flowchart stencil', () => {
    expect(FLOWCHART_STENCILS.map((s) => s.id)).toEqual(
      ['process', 'decision', 'terminal', 'data', 'manual', 'preparation', 'connector'],
    );
    for (const s of FLOWCHART_STENCILS) {
      const { ops } = stencilInsertOps(s, { x: 0, y: 0, width: 0, height: 0 }, { layer: 'main', newId: idMinter(s.id) });
      expect(insertedNodes(ops as never)[0]!.data.diagram?.outline).toBe(s.outline);
    }
  });

  it("colors the body and its text with diagramScene's node style, or the style it is given", () => {
    const colors = (style?: typeof DEFAULT_NODE_STYLE) => {
      const [box, text] = insertedNodes(stencilInsertOps(byId('process'), { x: 0, y: 0, width: 0, height: 0 }, {
        layer: 'main', newId: idMinter(), ...(style ? { style } : {}),
      }).ops as never);
      return [box!.data.fill?.paint.color, box!.data.stroke?.paint.color, box!.data.stroke?.width, text!.data.fill?.paint.color];
    };
    expect(colors()).toEqual([DEFAULT_NODE_STYLE.fill, DEFAULT_NODE_STYLE.stroke, 2, DEFAULT_NODE_STYLE.text]);
    expect(colors({ fill: '#fff', stroke: '#333', text: '#111', strokeWidth: 1.5 })).toEqual(['#fff', '#333', 1.5, '#111']);
  });

  it("lays a stencil's own style over the style it is given", () => {
    const ring = { ...byId('connector'), style: { strokeWidth: 4 } };
    const [box, text] = insertedNodes(stencilInsertOps(ring, { x: 0, y: 0, width: 0, height: 0 }, {
      layer: 'main', newId: idMinter(), style: { fill: '#fff', stroke: '#333', text: '#111', strokeWidth: 1.5 },
    }).ops as never);
    expect([box!.data.fill?.paint.color, box!.data.stroke?.paint.color, box!.data.stroke?.width, text!.data.fill?.paint.color])
      .toEqual(['#fff', '#333', 4, '#111']);
  });

  it('sets its text rows in the face it is given', () => {
    const [, text] = insertedNodes(stencilInsertOps(byId('process'), { x: 0, y: 0, width: 0, height: 0 }, {
      layer: 'main', newId: idMinter(), font: { fontFamily: 'serif', fontSize: 15 },
    }).ops as never);
    expect((text!.data as { style?: { fontFamily: string; fontSize: number } }).style).toMatchObject({ fontFamily: 'serif', fontSize: 15 });
  });
});

describe('useStencilTool', () => {
  it('binds a drag to insert with the stencil kind', () => {
    const { result } = renderHook(() => useStencilTool(byId('process')));
    expect(result.current.id).toBe('stencil:process');
    const insert = result.current.bindings!.find((b) => b.actionId === 'insert')!;
    expect(insert.spec).toEqual({ kind: 'drag', mods: INSERT_DRAG_MODS });
    expect((insert.opts as { params: { kind: string } }).params.kind).toBe(stencilKind('process'));
    expect(stencilKind('process')).toBe('stencil:process');
  });
});

describe('useStencilInsert', () => {
  function insertDep(
    opts?: StencilInsertOptions, under?: InsertDep, pages?: { id: string; width: number; height: number }[], composition?: PoseComposition<RectPose>,
  ) {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), ...(composition ? { composition } : {}),
    });
    if (pages) createPageRun(scene, pages);
    const wrapper = ({ children }: { children: ReactNode }) => createElement(DepRegistryProvider, null, children);
    const { result } = renderHook(() => {
      useDepSource('scene', () => scene as never);
      if (under) useDepSource('insert', () => under);
      useStencilInsert(FLOWCHART_STENCILS, opts);
      return useDepRegistry();
    }, { wrapper });
    return { scene, dep: result.current.get('insert')! };
  }

  it('commits a stencil kind as a body in one undo entry', () => {
    const { scene, dep } = insertDep();
    const id = dep.commit({ x: 0, y: 0, width: 0, height: 0 }, { kind: stencilKind('terminal') } as never);
    expect(id).not.toBeNull();
    expect(scene.get(id!)?.kind).toBe('mark');
    expect(scene.historyEntries().map((e) => e.label)).toEqual(['Insert Terminal']);
    expect(scene.undo()).toBe(true);
    expect(scene.get(id!)).toBeUndefined();
  });

  it('answers null when the scene did not take the body, as on a layer the scene lacks', () => {
    const { scene, dep } = insertDep({ layer: 'absent' });
    let id: unknown;
    try {
      id = dep.commit({ x: 0, y: 0, width: 0, height: 0 }, { kind: stencilKind('terminal') } as never);
    } catch {
      id = 'threw';
    }
    expect(id).toBeNull();
    expect([...scene.nodes.keys()]).toEqual([]);
  });

  it('warns in development of a stencil kind it was handed no stencil for', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const { dep } = insertDep();
      dep.commit({ x: 0, y: 0, width: 0, height: 0 }, { kind: stencilKind(CONTAINER_STENCILS[0]!.id) } as never);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(`"${CONTAINER_STENCILS[0]!.id}"`));
    } finally {
      warn.mockRestore();
    }
  });

  it('hands a kind no stencil names to the insert dep it displaced', () => {
    const under = { commit: vi.fn(() => 'r1' as never), build: vi.fn(() => null), layer: () => 'main' } satisfies InsertDep;
    const { dep } = insertDep(undefined, under);
    const bounds = { x: 0, y: 0, width: 10, height: 10 };
    const select = { from: ['a' as never], selectNode: true };
    expect(dep.commit(bounds, { kind: 'rect' } as never, undefined, select)).toBe('r1');
    expect(under.commit).toHaveBeenCalledWith(bounds, { kind: 'rect' }, undefined, select);
    dep.build!(bounds, { kind: 'rect' } as never);
    expect(under.build).toHaveBeenCalledTimes(1);
    dep.commit(bounds, { kind: stencilKind('process') } as never);
    expect(under.commit).toHaveBeenCalledTimes(1);
  });

  it('inserts nothing for a kind no stencil names when nothing is beneath it', () => {
    const { scene, dep } = insertDep();
    expect(dep.commit({ x: 0, y: 0, width: 10, height: 10 }, { kind: 'rect' } as never)).toBeNull();
    expect([...scene.roots]).toEqual([]);
  });

  it('builds bodies in the style it is given', () => {
    const { scene, dep } = insertDep({ style: { fill: '#fafafa', stroke: '#222', text: '#000' } });
    const id = dep.commit({ x: 0, y: 0, width: 0, height: 0 }, { kind: stencilKind('process') } as never)!;
    expect((scene.get(id)!.data as { fill: { paint: { color: string } } }).fill.paint.color).toBe('#fafafa');
  });

  it("keeps a stencil's own stroke width under the style it is given", () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
    const wrapper = ({ children }: { children: ReactNode }) => createElement(DepRegistryProvider, null, children);
    const heavy = [{ ...byId('connector'), id: 'heavy', style: { strokeWidth: 4 } }];
    const { result } = renderHook(() => {
      useDepSource('scene', () => scene as never);
      useStencilInsert(heavy, { style: { fill: '#fafafa', stroke: '#222', text: '#000' } });
      return useDepRegistry();
    }, { wrapper });
    const id = result.current.get('insert')!.commit({ x: 0, y: 0, width: 0, height: 0 }, { kind: stencilKind('heavy') } as never)!;
    expect((scene.get(id)!.data as { stroke: { width: number; paint: { color: string } } }).stroke).toMatchObject({ width: 4, paint: { color: '#222' } });
  });

  describe('inside a container turned a quarter', () => {
    const ROWS: DiagramStencil = {
      id: 'record', label: 'Record', outline: 'rect', size: { width: 120, height: 90 },
      rows: [{ kind: 'label', text: 'Name' }, { kind: 'divider' }, { kind: 'label', text: 'field' }],
    };
    function turned() {
      const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
      const wrapper = ({ children }: { children: ReactNode }) => createElement(DepRegistryProvider, null, children);
      const { result } = renderHook(() => {
        useDepSource('scene', () => scene as never);
        useStencilInsert([ROWS], { containers: CONTAINER_STENCILS });
        return useDepRegistry();
      }, { wrapper });
      const dep = result.current.get('insert')!;
      const box = dep.commit({ x: 0, y: 0, width: 800, height: 800 }, { kind: stencilKind('container') } as never)!;
      scene.setPose(box, { ...scene.get(box)!.pose, rotation: Math.PI / 2 });
      const world = (id: string) => scenePoseFrame(scene as never).world(id as NodeId) as RectPose;
      return { scene, dep, box, world };
    }
    const upright = (r: number | undefined) => {
      const turn = ((r ?? 0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
      return Math.min(turn, 2 * Math.PI - turn);
    };
    const inside = (outer: RectPose, inner: RectPose) => {
      const cx = inner.x + inner.width / 2;
      const cy = inner.y + inner.height / 2;
      return cx >= outer.x - 1e-6 && cx <= outer.x + outer.width + 1e-6 && cy >= outer.y - 1e-6 && cy <= outer.y + outer.height + 1e-6;
    };

    for (const [how, bounds] of [['clicked', { x: 400, y: 400, width: 0, height: 0 }], ['drawn', { x: 340, y: 360, width: 160, height: 100 }]] as const) {
      it(`keeps a ${how} body upright in world with every row inside it`, () => {
        const { scene, dep, box, world } = turned();
        const id = dep.commit(bounds, { kind: stencilKind('record') } as never)!;
        expect(scene.get(id)!.parent).toBe(box);
        const body = world(id);
        expect(upright(body.rotation)).toBeCloseTo(0, 9);
        const rows = scene.childrenOf(id);
        expect(rows.length).toBeGreaterThan(1);
        for (const row of rows) expect(inside(body, world(row))).toBe(true);
      });

      it(`keeps a ${how} pool upright in world with its title and lanes inside it`, () => {
        const { scene, dep, world } = turned();
        const size = how === 'clicked' ? bounds : { x: 200, y: 250, width: 400, height: 300 };
        const pool = dep.commit(size, { kind: stencilKind('pool-rows') } as never)!;
        const p = world(pool);
        expect(upright(p.rotation)).toBeCloseTo(0, 9);
        const parts = scene.childrenOf(pool);
        expect(parts.length).toBeGreaterThan(1);
        for (const part of parts) expect(inside(p, world(part))).toBe(true);
      });
    }
  });

  it('puts a body drawn into a container on the layer an insert into that container goes on', () => {
    const scene = createScene<unknown, 'main' | 'over', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'over' }], registry: withDiagramRegistry() });
    const wrapper = ({ children }: { children: ReactNode }) => createElement(DepRegistryProvider, null, children);
    const { result } = renderHook(() => {
      useDepSource('scene', () => scene as never);
      useStencilInsert(FLOWCHART_STENCILS, { containers: CONTAINER_STENCILS });
      return useDepRegistry();
    }, { wrapper });
    const dep = result.current.get('insert')!;
    const box = dep.commit({ x: 0, y: 0, width: 400, height: 300 }, { kind: stencilKind('container') } as never)!;
    const before = scene.get(box)!.layer;
    const other = before === 'main' ? 'over' : 'main';
    scene.setLayer(box, other);
    const id = dep.commit({ x: 200, y: 150, width: 0, height: 0 }, { kind: stencilKind('process') } as never)!;
    expect(scene.get(id)!.parent).toBe(box);
    expect(scene.get(id)!.layer).toBe(other);
  });

  it('draws container stencils, and puts a shape drawn in a lane in that lane', () => {
    const { scene, dep } = insertDep({ containers: CONTAINER_STENCILS });
    const pool = dep.commit({ x: 0, y: 0, width: 480, height: 240 }, { kind: stencilKind('pool-rows') } as never)!;
    expect(scene.historyEntries().map((e) => e.label)).toEqual(['Insert Pool (rows)']);
    const [, second] = lanesOf(scene as never, pool);
    const shape = dep.commit({ x: 200, y: 180, width: 0, height: 0 }, { kind: stencilKind('process') } as never)!;
    expect(scene.get(shape)!.parent).toBe(second);
    const inner = dep.commit({ x: 200, y: 60, width: 0, height: 0 }, { kind: stencilKind('pool-columns') } as never)!;
    expect(scene.get(inner)!.parent).toBeNull();
  });

  it('puts a shape and a pool drawn on the second page on it, in its frame, where core puts an insert', () => {
    const pages = [{ id: 'p1', width: 300, height: 300 }, { id: 'p2', width: 600, height: 300 }];
    const { scene, dep } = insertDep({ containers: CONTAINER_STENCILS }, undefined, pages);
    const shape = dep.commit({ x: 400, y: 100, width: 100, height: 60 }, { kind: stencilKind('process') } as never)!;
    expect(scene.get(shape)).toMatchObject({ parent: 'p2', pose: { x: 60, y: 100 } });
    const pool = dep.commit({ x: 600, y: 20, width: 240, height: 200 }, { kind: stencilKind('pool-rows') } as never)!;
    expect(scene.get(pool)).toMatchObject({ parent: 'p2', pose: { x: 260, y: 20 } });
  });

  it("stores a pool's lanes and a body's rows by the scene's own composition", () => {
    const { scene, dep } = insertDep({ containers: CONTAINER_STENCILS }, undefined, undefined, IDENTITY_POSE_COMPOSITION as never);
    const world = (id: string) => scenePoseFrame(scene as never).world(id as NodeId) as RectPose;
    const pool = dep.commit({ x: 400, y: 300, width: 480, height: 240 }, { kind: stencilKind('pool-rows') } as never)!;
    const [lane] = lanesOf(scene as never, pool);
    expect(world(lane!)).toMatchObject({ x: 432, y: 300 });
    const box = dep.commit({ x: 1000, y: 800, width: 120, height: 60 }, { kind: stencilKind('process') } as never)!;
    const row = scene.childrenOf(box)[0]!;
    expect(world(row).x).toBeGreaterThanOrEqual(1000);
    expect(world(row).y).toBeGreaterThanOrEqual(800);
  });
});
