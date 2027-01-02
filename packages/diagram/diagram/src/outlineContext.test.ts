import { afterEach, describe, expect, it, vi } from 'vitest';
import { rectPath, type Path } from '@weasel-js/core/math';
import { boundsOfPath, type Rect } from '@weasel-js/geom';
import { boxForContent, contentBox, outlineDetail, outlinePath, outlineSolid, registerOutline, type OutlineDef } from './outline';
import { outlineContextOf } from './outlineContext';
import { bodyAt } from './connectTargets';
import { footprintNode } from './footprint';
import { buildGraph, type GraphNode } from './graph';
import { graphPortSites } from './layered/expand';
import { turnedOutline } from './outlines/table';
import { portsOf } from './ports';
import { diagramScene } from './fromData';
import { diagramShape } from './shape';
import { stencilInsertOps } from './stencil';
import type { DiagramNode } from './types';

const TALL = { width: 120, height: 200 };
const text = () => ({ width: 60, height: 20 });

interface Built { id: string; kind: 'mark'; pose: Rect; data: { diagram: DiagramNode } }

/** A tall fork built by `diagramScene`, holding `lines`. */
function fork(lines: string[], over: object = {}): { body: Built; rows: Rect[] } {
  const specs = diagramScene(
    { nodes: [{ id: 'f', outline: 'bar', lines, at: { x: 0, y: 0 }, ...TALL, ...over }], edges: [] }, { layout: 'none', measure: text },
  ) as unknown as (Built & { parent?: string })[];
  return { body: specs.find((s) => s.id === 'f')!, rows: specs.filter((s) => s.parent === 'f').map((s) => s.pose) };
}

const drawnBox = (body: Built): Rect =>
  boundsOfPath((diagramShape<Rect>().paint(body as never, body.pose, undefined as never)[0] as unknown as { path: Path }).path);

describe('a tall bar, labeled and not', () => {
  it('stops short of a strip its label lies in, and keeps its whole length with no label', () => {
    const { body, rows } = fork(['sync']);
    const bar = drawnBox(body);
    expect(bar.height).toBeLessThan(body.pose.height);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.y).toBeGreaterThanOrEqual(bar.height);
    expect(rows[0]!.y + rows[0]!.height).toBeLessThanOrEqual(body.pose.height);
    expect(drawnBox(fork([]).body).height).toBe(TALL.height);
  });

  it.each<[string, string[]]>([['labeled', ['sync']], ['unlabeled', []]])('is painted, picked, connected to, and laid out as one %s shape', (_name, lines) => {
    const { body } = fork(lines);
    const bar = drawnBox(body);
    const mid = bar.x + bar.width / 2;
    const foot = bar.y + bar.height;
    expect(boundsOfPath(diagramShape<Rect>().silhouette!(body as never, body.pose) as Path)).toEqual(bar);

    const participants = () => [{ node: body, pose: body.pose }];
    expect(bodyAt(participants, { x: mid, y: foot - 1 })?.end.nodeId).toBe('f');
    expect(bodyAt(participants, { x: mid, y: foot + 1 })).toBeNull();

    expect(portsOf(body, body.pose).find((p) => p.id === 's')!.point.y).toBeCloseTo(foot);
    const node = buildGraph(participants).node('f')!;
    expect(graphPortSites(node, node.bounds, 's')[0]!.point.y).toBeCloseTo(foot);
    // A margin lays the node out as its footprint, whose ports are cast onto the bar first.
    const roomy: GraphNode = { ...node, margin: { left: 10, top: 10, right: 10, bottom: 10 } };
    const grown = footprintNode(roomy);
    expect(grown.bounds.y + grown.ports!.find((p) => p.id === 's')!.at.v * grown.bounds.height).toBeCloseTo(foot);
  });

  it('reads a body saved before `labeled` was recorded by the rows it records', () => {
    const { body } = fork(['sync']);
    const { labeled, ...saved } = body.data.diagram;
    expect(labeled).toBe(true);
    expect(outlineContextOf(saved)).toEqual({ labeled: true });
    expect(drawnBox({ ...body, data: { ...body.data, diagram: saved } })).toEqual(drawnBox(body));
    expect(outlineContextOf({ outline: 'bar' })).toEqual({ labeled: false });
    expect(outlineContextOf(fork([]).body.data.diagram)).toEqual({ labeled: false });
  });

  it('reads a saved body with row ports by its recorded heights', () => {
    const { labeled: _, ...saved } = fork([], { rows: [{ kind: 'ports', left: [{ id: 'in', label: 'in' }] }] }).body.data.diagram;
    expect(saved.fixed).toBeDefined();
    expect(outlineContextOf(saved)).toEqual({ labeled: true });
  });

  it.each([[[]], [[{ kind: 'label' as const, text: 'sync' }]]])('centers a stencil dropped by a click on the bar it draws, with rows %j', (rows) => {
    const { ops } = stencilInsertOps(
      { id: 't', label: 'T', outline: 'bar', size: TALL, rows }, { x: 0, y: 0, width: 0, height: 0 },
      { layer: 'main', newId: () => 'n', measure: text },
    );
    const bar = drawnBox((ops[0]!.args as { node: Built }).node);
    expect(bar.y + bar.height / 2).toBeCloseTo(0);
  });
});

describe('OutlineContext', () => {
  let undo = (): void => {};
  afterEach(() => undo());

  it('reaches every method of a registered outline, turned or not', () => {
    const path = rectPath(0, 0, 1, 1);
    const def = {
      path: vi.fn<OutlineDef['path']>(() => path),
      detail: vi.fn<OutlineDef['path']>(() => path),
      solid: vi.fn<OutlineDef['path']>(() => path),
      content: vi.fn<NonNullable<OutlineDef['content']>>((b) => b),
      boxForContent: vi.fn<NonNullable<OutlineDef['boxForContent']>>((c) => c),
    };
    undo = registerOutline('test:told', def);
    const box = { x: 0, y: 0, width: 30, height: 40 };
    const ctx = { labeled: true };
    for (const name of ['test:told', turnedOutline('test:told')]) {
      for (const read of [outlinePath, outlineDetail, outlineSolid, contentBox]) read(name, box, ctx);
      boxForContent(name, box, ctx);
      for (const method of Object.values(def)) {
        expect(method.mock.lastCall![1]).toBe(ctx);
        method.mockClear();
      }
    }
  });
});
