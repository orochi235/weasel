import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import { createScene, nodeAsShown, type PoseComposition, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { StyledRun } from '@weasel-js/text';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from '../index';

type Data = { runs?: StyledRun[]; image?: { opacity?: number }; fill?: { paint?: { opacity?: number } }; stroke?: { paint?: { opacity?: number } }; background?: { paint?: { opacity?: number } } };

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
  const idOf = (source: string) => drafts.find((d) => d.source === source)!.id as NodeId;
  const dataAt = (source: string, ms: number): Data => {
    timeline.seek(ms);
    clock += 16;
    hosted.tick(clock);
    return nodeAsShown(scene.overrides, scene.get(idOf(source))!).data as Data;
  };
  return { dataAt, scene, idOf };
}

describe('opacity fades', () => {
  it('fades the runs a text holds now, not the ones it was imported with', () => {
    const { dataAt, scene, idOf } = play('<text id="t" x="0" y="10"><tspan fill="#ff0000">ab</tspan><tspan fill="#0000ff">cd</tspan>'
      + '<animate attributeName="opacity" from="1" to="0" dur="1s"/></text>');
    const runs = (scene.get(idOf('t'))!.data as Data).runs!;
    expect(runs.length).toBeGreaterThan(1);
    const edited = runs.map((r, i) => (i === 0 ? { ...r, text: 'xy' } : r));
    scene.update(idOf('t'), { data: { ...(scene.get(idOf('t'))!.data as object), runs: edited } } as never);
    const shown = dataAt('t', 500).runs!;
    expect(shown[0].text).toBe('xy');
    expect(shown[0].fill?.paint?.opacity).toBeCloseTo(0.5, 5);
  });

  it('leaves an image alone as its group\'s fill opacity moves', () => {
    const { dataAt } = play('<g id="g" fill-opacity="1"><animate attributeName="fill-opacity" from="0" to="1" dur="1s"/>'
      + '<rect id="r" width="5" height="5" fill="red"/><image id="i" href="a.png" width="10" height="10"/></g>');
    expect(dataAt('r', 500).fill?.paint?.opacity).toBeCloseTo(0.5, 5);
    expect(dataAt('i', 500).image?.opacity ?? 1).toBeCloseTo(1, 5);
  });

  it('fades a framed text\'s glyphs and its box with an animated ancestor, from a factor that starts at 0', () => {
    const { dataAt } = play('<g id="g"><animate attributeName="opacity" from="0" to="1" dur="1s"/>'
      + '<g id="note" data-weasel-text-frame="true"><rect x="0" y="0" width="40" height="20" fill="#ffff00"/>'
      + '<text x="4" y="4" dominant-baseline="text-before-edge" data-weasel-width="32" data-weasel-height="12" fill="#000000">hi</text></g></g>');
    const half = dataAt('note', 500);
    expect(half.fill?.paint?.opacity).toBeCloseTo(0.5, 5);
    expect(half.background?.paint?.opacity).toBeCloseTo(0.5, 5);
    const quarter = dataAt('note', 250);
    expect(quarter.fill?.paint?.opacity).toBeCloseTo(0.25, 5);
    expect(quarter.background?.paint?.opacity).toBeCloseTo(0.25, 5);
  });

  describe('a text\'s animated paint opacity reaches the runs that take it, and no others', () => {
    /** The text's runs at the animation's midpoint, by their letters. */
    const runsAt = (attr: 'fill' | 'stroke', paint: string, spans: string) => {
      const { dataAt } = play(`<text id="t" x="0" y="10" ${attr}="${paint}" ${attr}-opacity=".8">`
        + `<animate attributeName="${attr}-opacity" from="1" to="0" dur="1s"/>ab${spans}</text>`);
      const data = dataAt('t', 500);
      const byText = new Map(data.runs?.map((r) => [r.text, r]));
      return { data, byText };
    };

    it('fades the node\'s own fill, which its plain runs paint in', () => {
      const { data, byText } = runsAt('fill', '#ff0000', '<tspan font-weight="bold">cd</tspan>');
      expect(data.fill?.paint?.opacity).toBeCloseTo(0.5, 5);
      expect(byText.get('cd')?.fill).toBeUndefined();
    });

    it('fades a span with a fill of its own once, at the animated value in place of the static one', () => {
      const { byText } = runsAt('fill', '#ff0000', '<tspan fill="#0000ff">cd</tspan>');
      expect(byText.get('cd')?.fill?.paint?.opacity).toBeCloseTo(0.5, 5);
    });

    it('leaves a span that sets its own fill-opacity at it', () => {
      const { byText } = runsAt('fill', '#ff0000', '<tspan fill-opacity=".7">cd</tspan>');
      expect(byText.get('cd')?.fill?.paint?.opacity).toBeCloseTo(0.7, 5);
    });

    it('fades a span with a stroke of its own once', () => {
      const { data, byText } = runsAt('stroke', '#000000', '<tspan stroke="#00ff00">cd</tspan>');
      expect(data.stroke?.paint?.opacity).toBeCloseTo(0.5, 5);
      expect(byText.get('cd')?.stroke?.paint?.opacity).toBeCloseTo(0.5, 5);
    });

    it('leaves a span that sets its own stroke-opacity at it', () => {
      const { byText } = runsAt('stroke', '#000000', '<tspan stroke-opacity=".7">cd</tspan>');
      expect(byText.get('cd')?.stroke?.paint?.opacity).toBeCloseTo(0.7, 5);
    });
  });

  it('keeps the opacity of a pattern\'s picture under an animated fill-opacity', () => {
    const { dataAt } = play('<defs><pattern id="p" patternUnits="userSpaceOnUse" width="10" height="10">'
      + '<image href="tile.png" width="10" height="10" opacity=".25"/></pattern></defs>'
      + '<rect id="r" width="10" height="10" fill="url(#p)" fill-opacity=".5"><animate attributeName="fill-opacity" from=".5" to="1" dur="1s"/></rect>');
    expect(dataAt('r', 500).fill?.paint?.opacity).toBeCloseTo(0.1875, 5);
  });
});
