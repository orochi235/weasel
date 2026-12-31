/** What `unpackSvgFiles` fits and centers: everything a file draws, and nothing it hides or clips away. */
import { describe, expect, it, vi } from 'vitest';
import {
  applyOpsTo, contentBoxes, derivedDepOf, nodeShapesOf, pathEffectParts, sceneContentBounds, sceneToAdapter, unionAabb,
  worldPoses, type IngestCtx, type RectPose,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { boundsOfPath } from '@weasel-js/geom';
import { unpackSvgFiles } from './unpackFiles';
import { docScene, type DocScene } from '../testing/documentScene';
import { effectAttrs } from '../meta/sceneMetaEffect';

const VIEW = { x: 0, y: 0, width: 800, height: 600 };

/** Drop a file of each of `bodies` into an empty scene whose viewport is `view`. */
async function drop(bodies: string | string[], view: RectPose = VIEW, perPx = { x: 1, y: 1 }): Promise<{ scene: DocScene; at: (label: string) => RectPose; batches: number }> {
  const scene = docScene();
  let batches = 0;
  const ctx = {
    point: null, viewportWorldRect: () => view, worldPerPx: () => perPx, scene,
    applyOps: (ops: Op[], label?: string) => { batches++; scene.batch(label ?? 'Unpack', () => applyOpsTo(sceneToAdapter(scene), ops)); },
  } as unknown as IngestCtx;
  await unpackSvgFiles([bodies].flat().map((body) =>
    new File([`<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene">${body}</svg>`], 'a.svg', { type: 'image/svg+xml' })), ctx);
  const at = (label: string): RectPose => {
    const node = [...scene.nodes.values()].find((n) => n.data.label === label)!;
    return worldPoses(scene)(node.id);
  };
  return { scene, at, batches };
}

const named = (label: string): string => `wzs:label="${label}"`;
const SQUARE = `<rect ${named('seen')} width="100" height="100"/>`;
/** A 100-square's pose unscaled and centered in {@link VIEW}. */
const CENTERED = { x: 350, y: 250, width: 100, height: 100 };

/** The box of everything `scene` draws. */
function drawn(scene: DocScene, scale = 1): RectPose {
  const view = { get: (id: NodeId) => scene.get(id), childrenOf: (id: NodeId) => scene.childrenOf(id), layers: scene.layers, shapes: nodeShapesOf(scene) };
  const boxes = contentBoxes(view as never, worldPoses(scene), { scale });
  return sceneContentBounds(scene, boxes.boxOf)!;
}

describe('fitting a dropped SVG', () => {
  it('counts the width of a stroke on a path with no height', async () => {
    const { scene } = await drop('<path d="M0 0H300" stroke="#000" stroke-width="200"/>', { x: 0, y: 0, width: 1000, height: 100 });
    expect(drawn(scene).height).toBeCloseTo(90);
  });

  it('counts a stroke a path inherits from its group', async () => {
    const { scene } = await drop('<g stroke="#000" stroke-width="200"><path d="M0 0H300"/></g>', { x: 0, y: 0, width: 1000, height: 100 });
    expect([...scene.nodes.values()].find((n) => n.kind === 'mark')!.data.stroke).toBe('inherit');
    expect(([...scene.nodes.values()].find((n) => n.kind === 'group')!.data.stroke as { width: number }).width).toBeCloseTo(90);
  });

  it('leaves out a hidden layer, which arrives hidden where the file has it', async () => {
    const { at, scene } = await drop(`${SQUARE}<g display="none"><rect ${named('far')} x="9000" width="100" height="100"/></g>`);
    expect(at('seen')).toMatchObject(CENTERED);
    expect(at('far')).toMatchObject({ x: 9350, width: 100 });
    expect([...scene.nodes.values()].some((n) => n.hidden)).toBe(true);
  });

  it('leaves out a hidden child of a shown group', async () => {
    const { at } = await drop(`<g>${SQUARE}<rect display="none" x="9000" width="100" height="100"/></g>`);
    expect(at('seen')).toMatchObject(CENTERED);
  });

  it('fits where a file that hides everything would draw', async () => {
    const { at } = await drop(`<g display="none">${SQUARE}</g>`);
    expect(at('seen')).toMatchObject(CENTERED);
  });

  it.each([
    ['a transparent element', '<rect x="9000" width="100" height="100" opacity="0"/>'],
    ['a transparent group', '<g opacity="0"><rect x="9000" width="100" height="100" stroke="#000"/></g>'],
    ['a shape with neither fill nor stroke', '<rect x="9000" width="100" height="100" fill="none"/>'],
    ['a shape taking `none` from its group', '<g fill="none"><rect x="9000" width="100" height="100"/></g>'],
    ['a transparent color', '<rect x="9000" width="100" height="100" fill="rgba(0,0,0,0)"/>'],
    ['a gradient of transparent stops', '<linearGradient id="t"><stop stop-color="#fff" stop-opacity="0"/></linearGradient><rect x="9000" width="100" height="100" fill="url(#t)"/>'],
    ['transparent text', '<text x="9000" y="50" opacity="0">far</text>'],
    ['a transparent image', '<image x="9000" width="100" height="100" href="data:image/png;base64,AA" opacity="0"/>'],
    ['a transparent line and its marker', '<marker id="m" markerWidth="9" markerHeight="9"><path d="M0 0L4 2L0 4Z" fill="#f00"/></marker>'
      + '<path d="M9000 0H9100" stroke="#000" marker-end="url(#m)" opacity="0"/>'],
    ['a transparent stroke round a fill that shows', '<rect width="100" height="100" stroke="#000" stroke-width="900" stroke-opacity="0"/>'],
  ])('leaves out %s', async (_what, hidden) => {
    const { at } = await drop(SQUARE + hidden);
    expect(at('seen')).toMatchObject(CENTERED);
  });

  it('counts a marker head in its own paint on a line that has none', async () => {
    const { at } = await drop(`${SQUARE}<marker id="m" markerWidth="9" markerHeight="9"><path d="M0 0L4 2L0 4Z" fill="#f00"/></marker>`
      + '<path d="M200 50H300" fill="none" stroke="none" stroke-width="1" marker-end="url(#m)"/>');
    expect(at('seen').x).toBeLessThan(300);
  });

  it('counts what a transparent mark holds, and not the mark', async () => {
    const { at } = await drop(`<g wzs:role="mark"><rect x="9000" width="100" height="100" fill="none"/><g>${SQUARE}</g></g>`);
    expect(at('seen')).toMatchObject(CENTERED);
  });

  it('leaves out an intersection with nothing in it, which stays as wide as its operands', async () => {
    const box = (x: number): string => `<rect x="${x}" width="100" height="100" fill="#f00"/>`;
    const { at } = await drop(`${SQUARE}<g fill="#f00"><g data-weasel-boolean="intersect" display="none">${box(5000)}${box(9000)}</g></g>`);
    expect(at('seen')).toMatchObject(CENTERED);
  });

  it('fits where a file that draws nothing visible would draw', async () => {
    const { at } = await drop(`<g opacity="0">${SQUARE}</g>`);
    expect(at('seen')).toMatchObject(CENTERED);
  });

  it('leaves out what a clip cuts away', async () => {
    const { at } = await drop('<clipPath id="c"><rect width="100" height="100"/></clipPath>'
      + `<g clip-path="url(#c)"><rect ${named('seen')} width="100" height="100"/><rect x="9000" width="10" height="10"/></g>`);
    expect(at('seen')).toMatchObject(CENTERED);
  });

  it('leaves out what the page it was saved on cuts off, which arrives cut off', async () => {
    const { scene, at } = await drop(`<clipPath id="p"><rect width="100" height="100"/></clipPath><g wzs:role="page" wzs:page-id="p1" clip-path="url(#p)">`
      + `${SQUARE}<rect x="50" width="5000" height="10"/></g>`);
    expect(at('seen')).toMatchObject(CENTERED);
    expect(scene.get(scene.roots[0]!)).toMatchObject({ kind: 'group', clip: 'outline', pose: CENTERED });
  });

  it('counts a copy a clipped mark draws outside its clip', async () => {
    const { at } = await drop('<clipPath id="c"><rect width="100" height="100"/></clipPath>'
      + `<g wzs:role="mark">${SQUARE}<g clip-path="url(#c)"><rect width="10" height="10"/></g><g><rect x="300" width="100" height="100"/></g></g>`);
    expect(at('seen')).toMatchObject({ x: 200, y: 250, width: 100, height: 100 });
  });
});

describe('fitting a stroke that keeps its width on screen', () => {
  const pinned = (width: number, stroke: number): string =>
    `<path ${named('line')} d="M0 0H${width}" stroke="#000" stroke-width="${stroke}" vector-effect="non-scaling-stroke"/>`;
  /** A line `width` long above a `side`-square, whose stroke is `stroke` px. */
  const file = (width: number, stroke: number, side: number): string => `${pinned(width, stroke)}<rect y="${side}" width="${side}" height="${side}"/>`;

  it.each([[0.25, 1], [1, 1], [4, 1], [0.25, -1], [4, -1]])('centers and fits it at zoom %d, y running %d', async (zoom, up) => {
    const view = { x: 0, y: 0, width: 800 / zoom, height: 600 / zoom };
    for (const [width, stroke, shrinks] of [[100 / zoom, 40, false], [9000 / zoom, 300, true]] as const) {
      const { scene, at } = await drop(file(width, stroke, 100 / zoom), view, { x: 1 / zoom, y: up / zoom });
      const box = drawn(scene, zoom);
      expect(box.x + box.width / 2).toBeCloseTo(view.width / 2, 1);
      expect(box.y + box.height / 2).toBeCloseTo(view.height / 2, 1);
      expect(at('line').width < width * 0.999).toBe(shrinks);
      if (shrinks) expect(box.width).toBeCloseTo(view.width * 0.9, 0);
    }
  });

  it('shrinks no further than makes room for the stroke', async () => {
    // Half of the stroke's 200 px is above the rect, which leaves 440 of the view's 540 for it.
    const { scene, at } = await drop(`${pinned(10, 200)}<rect ${named('tall')} width="10" height="1000"/>`);
    expect(drawn(scene).height).toBeCloseTo(540, 0);
    expect(at('tall').height).toBeCloseTo(440, 0);
  });

  it('fits the geometry alone where the stroke is wider than the view', async () => {
    const { at } = await drop(`${pinned(10, 5000)}<rect ${named('tall')} width="10" height="1000"/>`);
    expect(at('tall').height).toBeCloseTo(540, 0);
  });
});

describe('dropping a live path effect', () => {
  const attr = (v: string): string => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  /** A zigzag written ahead of its source, `width` by `height`, with `baked` as the paths it was written as. */
  const zigzag = (width: number, height = 100, baked = `M0 -40H${width}V100Z`): string => {
    const { effect, 'depends-on': on } = effectAttrs({ effect: { kind: 'zigzag', size: 40, ridges: 3 }, dependsOn: ['src'] });
    return `<g wzs:effect="${attr(effect!)}" wzs:depends-on="${attr(on!)}"><path d="${baked}"/></g><rect id="src" width="${width}" height="${height}" fill="#ff0000"/>`;
  };
  const effectIn = (scene: DocScene) => [...scene.nodes.values()].find((n) => n.data.pathEffect !== undefined)!;
  const boundsIn = (scene: DocScene): RectPose => {
    const node = effectIn(scene);
    return unionAabb((pathEffectParts(node, (node.dependsOn as NodeId[]).map((d) => derivedDepOf(scene, d))) ?? []).map((p) => boundsOfPath(p.path)))!;
  };

  it('opens it live over a source written after it, and undoes and redoes as one step', async () => {
    const { scene, batches } = await drop(zigzag(400));
    expect(batches).toBe(1);
    expect(effectIn(scene).data.pathEffect).toMatchObject({ kind: 'zigzag', size: 40 });
    const before = boundsIn(scene);
    scene.undo();
    expect(scene.nodes.size).toBe(0);
    scene.redo();
    expect(boundsIn(scene)).toEqual(before);
  });

  it('shrinks the effect\'s own lengths with a file shrunk to fit', async () => {
    const { scene } = await drop(zigzag(4000));
    // The zigzag reaches 40 past the source at either end.
    const shrink = 720 / 4080;
    expect((effectIn(scene).data.pathEffect as { size: number }).size).toBeCloseTo(40 * shrink, 5);
    const [at, source] = [boundsIn(scene), scene.get((effectIn(scene).dependsOn as NodeId[])[0]!)!.pose];
    expect(at.height - source.height).toBeCloseTo(2 * 40 * shrink, 0);
  });

  it('fits what the effect draws live, not the paths it was written as', async () => {
    const stale = await drop(zigzag(400, 100, 'M5000 5000H9000V9000Z'));
    const source = (effectIn(stale.scene).dependsOn as NodeId[])[0]!;
    expect(worldPoses(stale.scene)(source)).toMatchObject({ x: 200, y: 250, width: 400, height: 100 });
    // 500 tall fits the view, and what the zigzag adds above and below it does not.
    const small = await drop(zigzag(400, 500, 'M0 0H1V1Z'));
    expect(boundsIn(small.scene).height).toBeCloseTo(540, 0);
  });

  it('skips a file whose effects all open as nothing, which moves no later file on', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { effect, 'depends-on': on } = effectAttrs({ effect: { kind: 'zigzag', size: 40, ridges: 3 }, dependsOn: ['gone'] });
    const empty = `<g wzs:effect="${attr(effect!)}" wzs:depends-on="${attr(on!)}"/>`;
    const { scene, batches, at } = await drop([empty + empty, SQUARE]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no drawable nodes'));
    warn.mockRestore();
    expect(batches).toBe(1);
    expect(scene.nodes.size).toBe(1);
    expect(at('seen')).toMatchObject(CENTERED);
  });
});
