/** What `unpackSvgFiles` fits and centers: everything a file draws, and nothing it hides or clips away. */
import { describe, expect, it } from 'vitest';
import {
  applyOpsTo, contentBoxes, nodeShapesOf, sceneContentBounds, sceneToAdapter, worldPoses,
  type IngestCtx, type NodeId, type Op, type RectPose,
} from '@weasel-js/core';
import { unpackSvgFiles } from './unpackFiles';
import { docScene, type DocScene } from './testing/documentScene';

const VIEW = { x: 0, y: 0, width: 800, height: 600 };

/** Drop `body`'s file into an empty scene whose viewport is `view`. */
async function drop(body: string, view: RectPose = VIEW): Promise<{ scene: DocScene; at: (label: string) => RectPose }> {
  const scene = docScene();
  const ctx = {
    point: null, viewportWorldRect: () => view, scene,
    applyOps: (ops: Op[], label: string) => { scene.batch(label, () => applyOpsTo(sceneToAdapter(scene), ops)); },
  } as unknown as IngestCtx;
  await unpackSvgFiles([new File([`<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene">${body}</svg>`], 'a.svg', { type: 'image/svg+xml' })], ctx);
  const at = (label: string): RectPose => {
    const node = [...scene.nodes.values()].find((n) => n.data.label === label)!;
    return worldPoses(scene)(node.id);
  };
  return { scene, at };
}

const named = (label: string): string => `wzs:label="${label}"`;
const SQUARE = `<rect ${named('seen')} width="100" height="100"/>`;
/** A 100-square's pose unscaled and centered in {@link VIEW}. */
const CENTERED = { x: 350, y: 250, width: 100, height: 100 };

/** The box of everything `scene` draws. */
function drawn(scene: DocScene): RectPose {
  const view = { get: (id: NodeId) => scene.get(id), childrenOf: (id: NodeId) => scene.childrenOf(id), layers: scene.layers, shapes: nodeShapesOf(scene) };
  const boxes = contentBoxes(view as never, (id) => scene.get(id)?.pose);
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

  it('leaves out what a clip cuts away', async () => {
    const { at } = await drop('<clipPath id="c"><rect width="100" height="100"/></clipPath>'
      + `<g clip-path="url(#c)"><rect ${named('seen')} width="100" height="100"/><rect x="9000" width="10" height="10"/></g>`);
    expect(at('seen')).toMatchObject(CENTERED);
  });

  it('counts a copy a clipped mark draws outside its clip', async () => {
    const { at } = await drop('<clipPath id="c"><rect width="100" height="100"/></clipPath>'
      + `<g wzs:role="mark">${SQUARE}<g clip-path="url(#c)"><rect width="10" height="10"/></g><g><rect x="300" width="100" height="100"/></g></g>`);
    expect(at('seen')).toMatchObject({ x: 200, y: 250, width: 100, height: 100 });
  });
});
