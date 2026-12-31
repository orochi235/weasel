/** What an opacity reaches of an imported node: each paint it draws with, faded once by every opacity over it. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import { createScene, nodeAsShown, type PoseComposition, type RectPose } from '@weasel-js/core';
import { markerOf, registerMarker } from '@weasel-js/stroke';
import { pathFromD } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/routing';
import { groupBoxLeaf, svgLeafFromKit } from '../export/kitLeaf';
import type { SvgKitLeafData } from '../export/fromKit';
import { parseSvg, serializeSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose, type SvgNode } from '../index';

const BOX = { x: 0, y: 0, width: 80, height: 40 };
const DEFS = '<marker id="head" markerWidth="4" markerHeight="4"><path d="M0 0L4 2L0 4Z" fill="#ff0000" stroke="#00ff00"/></marker>';
const inner = (n: SvgNode): string => serializeSvg([n], { viewBox: BOX }).replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '');

const LINE = '<path id="it" d="M0 0H50" stroke="#000" stroke-opacity=".5" marker-end="url(#head)"/>';
const PINNED = LINE.replace('#head', '#app-pin');
const FRAMED = inner({
  ...svgLeafFromKit({ text: 'hi', style: { fontSize: 10 }, background: { paint: { color: '#ffff00' } }, shadow: { x: 2, y: 2, blur: 4, alpha: 0.6 } }, BOX)!, id: 'it',
});
const STATED = FRAMED.replace('id="it"', 'id="it" wzs:shadow="2 2 4 0.6"');
const BOXED = inner({
  kind: 'group', id: 'it', groupBox: true, children: [
    groupBoxLeaf({ background: { paint: { color: '#ffff00' } }, border: { paint: { color: '#000000' }, width: 2 } }, BOX)!,
    { kind: 'group', children: [{ kind: 'path', path: { kind: 'rect', x: 5, y: 5, width: 5, height: 5 }, fill: { kind: 'solid', color: '#ff0000' } }] },
  ],
});

/** `body` imported; `at(ms)` is the data element `it` shows then. */
function play(body: string): (ms: number) => SvgKitLeafData {
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene">${DEFS}${body}</svg>`);
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let n = 0;
  const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  const id = drafts.find((d) => d.source === 'it')!.id as NodeId;
  const timeline = parsed.clip && hosted.animator.timeline({ ...bindClip(parsed.clip, svgClipBinder(scene, parsed, drafts)), autoplay: false });
  return (ms) => {
    timeline?.seek(ms);
    clock += 16;
    hosted.tick(clock);
    return nodeAsShown(scene.overrides, scene.get(id)!).data as SvgKitLeafData;
  };
}

type Painted = { paint?: { opacity?: number } } | undefined;
const alphaOf = (held: unknown): number => (held as Painted)?.paint?.opacity ?? 1;
const headOf = (d: SvgKitLeafData) => markerOf((d.stroke as Stroke).markerEnd) as unknown as { fill: { opacity?: number }; outline: { paint: { opacity?: number } } };

/** Each paint, where it is read, and its alpha unfaded. */
const PAINTS: [string, string, (d: SvgKitLeafData) => number, number][] = [
  ['a stroke', LINE, (d) => alphaOf(d.stroke), 0.5],
  ['a marker\'s own fill', LINE, (d) => headOf(d).fill.opacity ?? 1, 1],
  ['a marker\'s own outline', LINE, (d) => headOf(d).outline.paint.opacity ?? 1, 1],
  ['a registered marker\'s own fill', PINNED, (d) => headOf(d).fill.opacity ?? 1, 0.8],
  ['a text background', FRAMED, (d) => alphaOf(d.background), 1],
  ['a text shadow read from its drawing', FRAMED, (d) => d.shadow!.alpha, 0.6],
  ['a text shadow the metadata states', STATED, (d) => d.shadow!.alpha, 0.6],
  ['a group background', BOXED, (d) => alphaOf(d.background), 1],
  ['a group border', BOXED, (d) => alphaOf(d.border), 1],
];

let unregister = (): void => {};
beforeAll(() => { unregister = registerMarker({ id: 'app-pin', path: ({ size }) => pathFromD(`M0 0L${-size} ${size}Z`), fill: { kind: 'solid', color: '#ff0000', opacity: 0.8 } }); });
afterAll(() => unregister());

describe.each(PAINTS)('an opacity over %s', (_name, body, alpha, full) => {
  const RISE = '<animate attributeName="opacity" from="0" to="1" dur="1s"/>';

  it('fades it where it stands still, once for each opacity over it', () => {
    expect(alpha(play(body)(0))).toBeCloseTo(full);
    expect(alpha(play(`<g opacity="0">${body}</g>`)(0))).toBe(0);
    expect(alpha(play(`<g opacity=".5"><g opacity=".5">${body}</g></g>`)(0))).toBeCloseTo(full * 0.25);
  });

  it('fades it as an animated one rises from 0, under a still one', () => {
    const at = play(`<g opacity=".5"><g id="g" opacity="0">${RISE}${body}</g></g>`);
    expect(alpha(at(0))).toBeCloseTo(0);
    expect(alpha(at(500))).toBeCloseTo(full * 0.25);
  });
});

describe('a registered marker under an opacity, through a file', () => {
  const write = (markerEnd: Stroke['markerEnd']): string => serializeSvg([svgLeafFromKit({ path: pathFromD('M0 0H50'), stroke: { paint: { color: '#000000' }, width: 2, markerEnd } } as SvgKitLeafData, BOX)!]);
  const endOf = (svg: string) => (parseSvg(svg).nodes[0] as { stroke: Stroke }).stroke.markerEnd;

  it('keeps its key, and reads back faded', () => {
    expect((play(`<g opacity=".5">${PINNED}</g>`)(0).stroke as Stroke).markerEnd).toEqual({ key: 'app-pin', opacity: 0.5 });
    const svg = write({ key: 'app-pin', opacity: 0.5 });
    expect(svg).toContain('fill-opacity="0.4"');
    expect(endOf(svg)).toEqual({ key: 'app-pin', opacity: 0.5 });
  });

  it('is written plain where it has no paint to fade', () => {
    expect(write({ key: 'arrow', opacity: 0.5 })).toBe(write('arrow'));
  });
});
