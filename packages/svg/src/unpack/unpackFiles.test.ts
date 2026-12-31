import { describe, it, expect, vi } from 'vitest';
import { RIGID_POSE_COMPOSITION, type IngestCtx } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { solid, INHERIT } from '@weasel-js/paint';
import { unpackSvgFiles } from './unpackFiles';
import { svgLeafFromKit } from '../export/fromKit';
import { serializeSvg } from '../write/serialize';
import { effectAttrs } from '../meta/sceneMetaEffect';

type Inserted = { kind: string; data: Record<string, unknown>; pose: { width: number } };

/** A context whose 800-wide viewport clamps a 4000-wide file by 0.18. */
async function drop(svg: string, registry: object = {}): Promise<Inserted[]> {
  let minted = 0;
  const inserted: Inserted[] = [];
  const c = {
    point: null,
    viewportWorldRect: () => ({ x: 0, y: 0, width: 800, height: 600 }),
    applyOps: (ops: Op[]) => { for (const op of ops) inserted.push((op.args as { node: Inserted }).node); },
    scene: { layers: [{ id: 'main' }], mintId: () => `n${minted++}`, composition: RIGID_POSE_COMPOSITION, registry },
  } as unknown as IngestCtx;
  await unpackSvgFiles([new File([svg], 'a.svg', { type: 'image/svg+xml' })], c);
  return inserted;
}

describe('unpackSvgFiles fit-clamp', () => {
  it('scales a group\'s stroke with its leaves, and keeps an inherited stroke inherited', async () => {
    const nodes = await drop(`<svg xmlns="http://www.w3.org/2000/svg">
      <g stroke="#000" stroke-width="10" stroke-dasharray="20 10">
        <path d="M0 0H4000"/><path d="M0 9H4000" stroke-width="10"/>
      </g>
    </svg>`);
    const group = nodes.find((n) => n.kind === 'group')!;
    const [taker, own] = nodes.filter((n) => n.kind === 'mark');
    expect(taker!.data.stroke).toBe(INHERIT);
    const g = group.data.stroke as { width: number; dash: number[] };
    expect(g.width).toBeCloseTo(1.8);
    expect(g.dash[0]).toBeCloseTo(3.6);
    expect((own!.data.stroke as { width: number }).width).toBeCloseTo(1.8);
  });

  it('scales a framed text leaf\'s padding with its box', async () => {
    const framed = svgLeafFromKit({ text: 'hi', background: { paint: solid('#fff') }, padding: 100 }, { x: 0, y: 0, width: 4000, height: 400 })!;
    const nodes = await drop(serializeSvg([framed]));
    const text = nodes.find((n) => typeof n.data.text === 'string')!;
    expect(text.data.padding).toBeCloseTo(18);
  });

  it('scales a text leaf\'s frame edge, shadow, and minimum size with its box', async () => {
    const nodes = await drop('<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene"><path d="M0 0H4000"/>'
      + '<text y="100" font-size="100" wzs:edge="40 0.2" wzs:shadow="20 40 80 0.5" wzs:min-size="400 200">hi</text></svg>');
    const text = nodes.find((n) => typeof n.data.text === 'string')!;
    const { edge, shadow, minSize } = text.data as { edge: { width: number }; shadow: { x: number; y: number; blur: number }; minSize: { width: number } };
    expect(edge.width).toBeCloseTo(7.2);
    expect([shadow.x, shadow.y, shadow.blur]).toEqual([expect.closeTo(3.6), expect.closeTo(7.2), expect.closeTo(14.4)]);
    expect(minSize.width).toBeCloseTo(72);
  });

  it('scales the smallest size of a shape and of a group with their boxes', async () => {
    const nodes = await drop('<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene"><g wzs:min-size="400 200"><path d="M0 0H4000V100Z" wzs:min-size="400 200"/></g></svg>');
    expect(nodes.map((n) => (n.data.minSize as { width: number }).width)).toEqual([expect.closeTo(72), expect.closeTo(72)]);
  });

  const ROW = { childPoses: () => new Map() };
  const LAID_OUT = (width: number): string => '<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene">'
    + `<g wzs:layout="row" wzs:pickable="false" wzs:box="0 0 ${width} 200" wzs:box-content="0 0 ${width} 100"><path d="M0 0H${width}V100Z"/></g></svg>`;

  it('gives a container the layout its file names, with the rest of its own fields', async () => {
    const [group] = await drop(LAID_OUT(400), { layout: { row: ROW } });
    expect(group).toMatchObject({ layout: ROW, pickable: false, pose: { width: 400, height: 200 } });
  });

  it('leaves the layout off a container it shrinks to fit, whose gaps it cannot shrink, and scales its box', async () => {
    const [group] = await drop(LAID_OUT(4000), { layout: { row: ROW } });
    expect(group).not.toHaveProperty('layout');
    expect(group!.pose).toMatchObject({ width: expect.closeTo(720), height: expect.closeTo(36) });
  });

  it('fits a mark with what lies under it outside its own pose', async () => {
    const nodes = await drop('<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene">'
      + '<g wzs:role="mark"><path d="M0 0H20V20H0Z"/><g><path d="M1000 1000H1020V1020H1000Z"/></g></g></svg>');
    const mark = nodes[0]!;
    expect(mark.pose.width).toBeCloseTo(20 * (540 / 1020));
  });
});

describe('unpackSvgFiles skips', () => {
  it('a file whose drafts make no node, warning and leaving the next file where the first would land', async () => {
    const { effect, 'depends-on': dependsOn } = effectAttrs({ effect: { kind: 'zigzag', size: 2, ridges: 3 } as never, dependsOn: ['gone'] });
    const attr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const empty = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene"><g wzs:effect="${attr(effect!)}" wzs:depends-on="${attr(dependsOn!)}"/></svg>`;
    const batches: Op[][] = [];
    let minted = 0;
    const c = {
      point: null,
      viewportWorldRect: () => ({ x: 0, y: 0, width: 800, height: 600 }),
      applyOps: (ops: Op[]) => { batches.push(ops); },
      scene: { layers: [{ id: 'main' }], mintId: () => `n${minted++}`, composition: RIGID_POSE_COMPOSITION, registry: {} },
    } as unknown as IngestCtx;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const file = (svg: string, name: string) => new File([svg], name, { type: 'image/svg+xml' });
      await unpackSvgFiles([file(empty, 'empty.svg'), file('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0H10V10H0Z"/></svg>', 'b.svg')], c);
      expect(warn).toHaveBeenCalledWith('weasel ingest: svg "empty.svg" parsed to no drawable nodes');
    } finally {
      warn.mockRestore();
    }
    expect(batches).toHaveLength(1);
    const alone: Op[][] = [];
    await unpackSvgFiles([new File(['<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0H10V10H0Z"/></svg>'], 'b.svg', { type: 'image/svg+xml' })],
      { ...c, applyOps: (ops: Op[]) => { alone.push(ops); } } as IngestCtx);
    const poseOf = (ops: Op[]) => (ops[0]!.args as { node: Inserted & { pose: unknown } }).node.pose;
    expect(poseOf(batches[0]!)).toEqual(poseOf(alone[0]!));
  });
});

describe('unpackSvgFiles scene vocabulary', () => {
  it('locks a node the file wrote locked, once it is inserted', async () => {
    let minted = 0;
    const ops: Op[] = [];
    const c = {
      point: null,
      viewportWorldRect: () => ({ x: 0, y: 0, width: 800, height: 600 }),
      applyOps: (batch: Op[]) => { ops.push(...batch); },
      scene: { layers: [{ id: 'main' }], mintId: () => `n${minted++}`, composition: RIGID_POSE_COMPOSITION, registry: {} },
    } as unknown as IngestCtx;
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene">'
      + '<path id="a" d="M0 0H10V10H0Z" wzs:locked="true"/><path id="b" d="M20 0H30V10H20Z"/></svg>';
    await unpackSvgFiles([new File([svg], 'a.svg', { type: 'image/svg+xml' })], c);
    const inserted = ops.filter((o) => o.name === 'insert').map((o) => (o.args as { node: { id: string } }).node.id);
    const locked = ops.filter((o) => o.name === 'setLocked');
    expect(locked.map((o) => o.args)).toMatchObject([{ id: inserted[1], to: true }]);
    expect(ops.indexOf(locked[0]!)).toBeGreaterThan(ops.findIndex((o) => o.name === 'insert' && (o.args as { node: { id: string } }).node.id === inserted[inserted.length - 1]));
  });
});
