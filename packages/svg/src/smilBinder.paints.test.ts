import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import { dashPattern, tryParseColor } from '@weasel-js/paint';
import { createScene, nodeAsShown, type NodeId, type PoseComposition, type RectPose } from '@weasel-js/core';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from './index';

type Shown = { fill?: { paint?: { color?: string; opacity?: number } } | null; stroke?: { paint?: { color?: string }; width?: unknown; dash?: number[]; dashOffset?: unknown } };

/** `body` parsed, drafted into a scene and bound; `dataAt(source, ms)` is what element `source`'s node shows there. */
function play(body: string) {
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let n = 0;
  const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts)), autoplay: false });
  const dataAt = (source: string, ms: number): Shown => {
    timeline.seek(ms);
    clock += 16;
    hosted.tick(clock);
    const id = drafts.find((d) => d.source === source)!.id as NodeId;
    return nodeAsShown(scene.overrides, scene.get(id)!).data as Shown;
  };
  /** The fill color every mark shows at `ms`. */
  const fillsAt = (ms: number): (string | undefined)[] => {
    timeline.seek(ms);
    clock += 16;
    hosted.tick(clock);
    return drafts.filter((d) => d.kind === 'mark').map((d) => (nodeAsShown(scene.overrides, scene.get(d.id as NodeId)!).data as Shown).fill?.paint?.color);
  };
  return { dataAt, fillsAt };
}

describe('svgClipBinder on paints', () => {
  it('paints a shape whose fill or stroke is none', () => {
    const { dataAt } = play('<rect id="r" width="5" height="5" fill="none"><set attributeName="fill" to="red" dur="1s"/>'
      + '<set attributeName="stroke" to="blue" dur="1s"/></rect>');
    const shown = dataAt('r', 500);
    expect(shown.fill?.paint?.color).toBe('#ff0000');
    expect(shown.stroke).toMatchObject({ paint: { color: '#0000ff' }, width: 1 });
  });

  it('paints each color at its own alpha, under the shape\'s fill opacity alone', () => {
    const { dataAt } = play('<rect id="r" width="5" height="5" fill="rgba(255,0,0,0.5)"><animate attributeName="fill" from="rgba(255,0,0,0.5)" to="blue" dur="1s" fill="freeze"/></rect>'
      + '<rect id="s" width="5" height="5" fill="rgba(255,0,0,0.5)" fill-opacity="0.5"><animate attributeName="fill" from="rgba(255,0,0,0.5)" to="blue" dur="1s" fill="freeze"/></rect>');
    const alphaOf = (shown: Shown) => tryParseColor(shown.fill!.paint!.color!)![3] * (shown.fill!.paint!.opacity ?? 1);
    expect(alphaOf(dataAt('r', 0))).toBeCloseTo(0.5, 2);
    expect(alphaOf(dataAt('r', 1500))).toBeCloseTo(1, 5);
    expect(alphaOf(dataAt('s', 0))).toBeCloseTo(0.25, 2);
    expect(alphaOf(dataAt('s', 1500))).toBeCloseTo(0.5, 5);
  });

  it('keeps a non-scaling stroke width in px as it animates it', () => {
    const { dataAt } = play('<path id="p" d="M0 0L10 10" stroke="black" stroke-width="2" vector-effect="non-scaling-stroke">'
      + '<animate attributeName="stroke-width" from="2" to="4" dur="1s"/></path>');
    expect(dataAt('p', 500).stroke?.width).toEqual({ px: 3 });
  });

  it('leaves a non-scaling stroke\'s animated dashes and offset in its own units, as its static import does', () => {
    const { dataAt } = play('<g transform="scale(3)"><path id="p" d="M0 0L10 0" stroke="black" stroke-dasharray="2 2" vector-effect="non-scaling-stroke">'
      + '<animate attributeName="stroke-dasharray" from="2 2" to="4 4" dur="1s"/><animate attributeName="stroke-dashoffset" from="0" to="2" dur="1s"/></path></g>');
    expect(dataAt('p', 0).stroke?.dash).toEqual([2, 2]);
    expect(dataAt('p', 500).stroke).toMatchObject({ dash: [3, 3], dashOffset: 1 });
  });

  it('scales a group\'s stroke width on an unanimated child by the transform its parse baked into it', () => {
    const { dataAt } = play('<g id="g" transform="scale(2)" stroke="black" stroke-width="1"><animate attributeName="stroke-width" from="1" to="3" dur="1s"/>'
      + '<rect id="r" width="5" height="5"/></g>');
    expect(dataAt('r', 0).stroke?.width).toBeCloseTo(2, 5);
    expect(dataAt('r', 500).stroke?.width).toBeCloseTo(4, 5);
  });

  it('moves a group\'s stroke lengths on each child taking them, a translucent one included', () => {
    const { dataAt } = play('<g id="g" stroke="black" stroke-width="2" stroke-dasharray="2 2">'
      + '<animate attributeName="stroke-width" from="2" to="10" dur="1s"/><animate attributeName="stroke-dasharray" from="2 2" to="4 4" dur="1s"/>'
      + '<path id="a" d="M0 0L10 0" opacity="0.5"/><path id="b" d="M0 5L20 5"/></g>');
    for (const id of ['a', 'b']) expect(dataAt(id, 500).stroke).toMatchObject({ width: 6, dash: [3, 3] });
  });

  it('ends an inherited fill opacity\'s animation at the opacity it names', () => {
    const { dataAt } = play('<g fill-opacity="0.5"><rect id="r" width="5" height="5" fill="red">'
      + '<animate attributeName="fill-opacity" from="0.5" to="1" dur="1s" fill="freeze"/></rect></g>');
    expect(dataAt('r', 0).fill?.paint?.opacity ?? 1).toBeCloseTo(0.5, 5);
    expect(dataAt('r', 1500).fill?.paint?.opacity ?? 1).toBeCloseTo(1, 5);
  });

  it('keeps a translucent color\'s own alpha as its fill opacity rises from 0', () => {
    const { dataAt } = play('<rect id="r" width="5" height="5" fill="rgba(255,0,0,.25)" fill-opacity="0">'
      + '<animate attributeName="fill-opacity" from="0" to="1" dur="1s" fill="freeze"/></rect>');
    expect(dataAt('r', 500).fill?.paint?.opacity ?? 1).toBeCloseTo(0.125, 5);
    expect(dataAt('r', 1500).fill?.paint?.opacity ?? 1).toBeCloseTo(0.25, 5);
  });

  it('interpolates a dash pattern to one of another length, its own repeated out to match', () => {
    const { dataAt } = play('<path id="p" d="M0 0L10 0" stroke="black" stroke-dasharray="2 4"><animate attributeName="stroke-dasharray" to="1 2 3 4" dur="1s"/></path>');
    expect(dataAt('p', 500).stroke?.dash).toEqual([1.5, 3, 2.5, 4]);
    expect(dataAt('p', 1500).stroke?.dash).toEqual([2, 4, 2, 4]);
  });

  it('draws a solid stroke solid again once its dash animation lets go', () => {
    const { dataAt } = play('<path id="p" d="M0 0L10 0" stroke="black"><animate attributeName="stroke-dasharray" from="4 4" to="8 8" dur="1s"/></path>');
    expect(dataAt('p', 500).stroke?.dash).toEqual([6, 6]);
    expect(dashPattern(dataAt('p', 1500).stroke?.dash)).toBe('solid');
  });
});

describe('svgClipBinder on paints a <use> copy inherits', () => {
  const LATER = '<rect width="1" height="1" fill="#00ff00"><animate attributeName="x" from="0" to="1" dur="3s"/></rect>';

  it('moves every leaf of a used group with the paint its <use> inherits', () => {
    const { fillsAt } = play('<defs><g id="pair"><rect width="5" height="5"/><rect x="6" width="5" height="5"/></g></defs>'
      + '<g fill="red"><animate attributeName="fill" from="red" to="blue" dur="1s" fill="freeze"/><use href="#pair"/></g>' + LATER);
    expect(fillsAt(1500).slice(0, 2)).toEqual(['#0000ff', '#0000ff']);
  });

  it('leaves a used shape\'s own paint alone as the paint around its <use> moves', () => {
    const { fillsAt } = play('<defs><rect id="own" width="5" height="5" fill="red"/></defs>'
      + '<g fill="green"><animate attributeName="fill" from="green" to="blue" dur="1s" fill="freeze"/><use href="#own"/></g>' + LATER);
    expect(fillsAt(1500)[0]).toBe('#ff0000');
  });
});
