/**
 * An imported document's own markers last as long as the scenes holding them: they travel in the nodes' data
 * and leave nothing registered.
 */
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import type { MarkerRef, Stroke } from '@weasel-js/paint';
import type { PolygonPath } from '@weasel-js/geom';
import { parseSnapshot, stringifySnapshot } from '@weasel-js/core';
import { markerHeads, markerOf, markerReach, strokeInsets, getMarker, listMarkers } from '@weasel-js/stroke';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import { contentOf, docScene, pagedScene, reopened, saved, type DocScene } from '../testing/documentScene';
import type { SvgNode, SvgPathNode } from '../types';

const svgOf = (tip: string) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
  + `<defs><marker id="tip" overflow="visible" refX="3" refY="2" orient="auto"><path d="${tip}" fill="#ff0000"/></marker></defs>`
  + '<path d="M10 10 L90 10" fill="none" stroke="#000" stroke-width="2" marker-end="url(#tip)"/></svg>';
const SHORT = 'M0 0 L3 2 L0 4 Z';
const LONG = 'M-5 0 L3 2 L-5 4 Z';

const strokeIn = (scene: DocScene): Stroke => contentOf(scene)[0]!.data.stroke as Stroke;
/** The head's corners as drawn on a line from 0 to 80. */
const LINE: PolygonPath = { kind: 'polygon', commands: new Uint8Array([0, 1]), coords: new Float32Array([0, 0, 80, 0]), fillRule: 'nonzero' };
const headOf = (stroke: Stroke): number[] => markerHeads(LINE, stroke, 2, undefined).flatMap((h) => [...h.path.coords]);
/** `stroke` with its marker renamed `key`: what two documents that chose one key hold. */
const keyed = (stroke: Stroke, key: string): Stroke => ({ ...stroke, markerEnd: { ...(stroke.markerEnd as Exclude<MarkerRef, string>), key } });

describe('an imported marker', () => {
  it('is released with the scenes that use it', async () => {
    setFlagsFromString('--expose-gc');
    const gc = runInNewContext('gc') as () => void;
    const before = listMarkers().length;
    const open = (): WeakRef<object>[] => {
      const scenes = [reopened(svgOf(SHORT)), reopened(svgOf(SHORT))];
      return scenes.map((scene) => {
        const { markerEnd } = strokeIn(scene);
        expect(headOf(strokeIn(scene))).toHaveLength(6);
        return new WeakRef<object>(markerOf(markerEnd)!);
      });
    };
    const refs = open();
    for (let i = 0; i < 10 && refs.some((r) => r.deref()); i++) {
      await new Promise((r) => setTimeout(r, 0));
      gc();
    }
    expect(refs.map((r) => r.deref())).toEqual([undefined, undefined]);
    expect(listMarkers()).toHaveLength(before);
  });

  it('draws with nothing registered, its line stopping where its inset says', () => {
    const stroke = strokeIn(reopened(svgOf(SHORT)));
    expect(getMarker((stroke.markerEnd as { key: string }).key)).toBeUndefined();
    expect(headOf(stroke)).toEqual([74, -4, 80, 0, 74, 4]);
    expect(markerReach(stroke).world).toBeGreaterThan(6);
    const inset = { ...stroke, markerEnd: { key: 'k', drawing: { d: SHORT, inset: 3 } } };
    expect(strokeInsets(inset, 2)).toEqual({ start: 0, end: 6 });
  });

  it('draws its own in each of two scenes that share a key', () => {
    const a = keyed(strokeIn(reopened(svgOf(SHORT))), 'tip');
    const b = keyed(strokeIn(reopened(svgOf(LONG))), 'tip');
    expect(headOf(a)).toEqual([74, -4, 80, 0, 74, 4]);
    expect(headOf(b)).toEqual([64, -4, 80, 0, 64, 4]);
  });

  it('comes and goes with undo of the import, and redo', () => {
    const scene = docScene();
    reopened(svgOf(SHORT), scene);
    const drawn = headOf(strokeIn(scene));
    scene.undo();
    expect(contentOf(scene)).toHaveLength(0);
    scene.redo();
    expect(headOf(strokeIn(scene))).toEqual(drawn);
  });

  it('survives a save to JSON and a load', () => {
    const scene = reopened(svgOf(SHORT));
    const text = stringifySnapshot(scene.toJSON());
    const next = createScene<Record<string, unknown>, 'main' | 'notes', { x: number; y: number; width: number; height: number }>({
      systemLayers: [{ id: 'main' }, { id: 'notes', annotation: true }],
    });
    next.loadState(parseSnapshot(text));
    expect(strokeIn(next as DocScene)).toEqual(strokeIn(scene));
    expect(headOf(strokeIn(next as DocScene))).toEqual(headOf(strokeIn(scene)));
  });

  it('crosses a structured clone, as to a render worker', () => {
    const stroke = strokeIn(reopened(svgOf(SHORT)));
    expect(headOf(structuredClone(stroke))).toEqual(headOf(stroke));
  });

  it('goes with a node copied into another scene', () => {
    const from = reopened(svgOf(SHORT));
    const { pose, data } = contentOf(from)[0]!;
    const to = docScene();
    to.add({ kind: 'mark', layer: 'main', pose, data: structuredClone(data) });
    expect(headOf(strokeIn(to))).toEqual(headOf(strokeIn(from)));
  });

  it('exports and reopens under its key, drawn the same', async () => {
    const scene = reopened(svgOf(SHORT), pagedScene([{ id: 'p1', width: 100, height: 100 }]));
    const svg = await saved(scene);
    expect(svg).toMatch(/marker-end="url\(#tip-[^)]+\)"/);
    const back = strokeIn(reopened(svg));
    expect((back.markerEnd as { key: string }).key).toBe((strokeIn(scene).markerEnd as { key: string }).key);
    expect(headOf(back)).toEqual(headOf(strokeIn(scene)));
  });
});

describe('exporting markers that share a key', () => {
  const line = (markerEnd: MarkerRef): SvgNode => ({
    kind: 'path', path: LINE, fill: { kind: 'none' }, stroke: { paint: { kind: 'solid', color: '#000000' }, width: 2, markerEnd },
  });
  const heads = (nodes: SvgNode[]) => parseSvg(serializeSvg(nodes)).nodes
    .map((n) => headOf({ width: 2, markerEnd: (n as SvgPathNode).stroke!.markerEnd }));

  it('writes a def for each, and one for equal drawings', () => {
    const nodes = [line({ key: 'tip', drawing: { d: SHORT } }), line({ key: 'tip', drawing: { d: LONG } }), line({ key: 'tip', drawing: { d: SHORT } })];
    expect(serializeSvg(nodes).match(/<marker /g)).toHaveLength(2);
    const [a, b, c] = heads(nodes);
    expect(a).toEqual(headOf({ width: 2, markerEnd: { key: 'tip', drawing: { d: SHORT } } }));
    expect(b).toEqual(headOf({ width: 2, markerEnd: { key: 'tip', drawing: { d: LONG } } }));
    expect(c).toEqual(a);
  });

  it('keeps a drawing under a registered key apart from the registered marker', () => {
    const drawn: MarkerRef = { key: 'arrow', size: 3, drawing: { d: LONG } };
    const [a, b, c] = heads([line(drawn), line('arrow'), line({ key: 'arrow', drawing: { d: LONG } })]);
    expect(a).toEqual(headOf({ width: 2, markerEnd: drawn }));
    expect(b).toEqual(headOf({ width: 2, markerEnd: 'arrow' }));
    expect(c).toEqual(headOf({ width: 2, markerEnd: { key: 'arrow', drawing: { d: LONG } } }));
  });
});
