import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import { createScene, nodeAsShown, type NodeId, type PoseComposition, type RectPose } from '@weasel-js/core';
import type { StyledRun } from '@weasel-js/text';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from './index';

type Data = { runs?: StyledRun[]; image?: { opacity?: number }; fill?: { paint?: { opacity?: number } }; background?: { paint?: { opacity?: number } } };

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
      + '<text x="4" y="14" fill="#000000">hi</text></g></g>');
    const half = dataAt('note', 500);
    expect(half.fill?.paint?.opacity).toBeCloseTo(0.5, 5);
    expect(half.background?.paint?.opacity).toBeCloseTo(0.5, 5);
    const quarter = dataAt('note', 250);
    expect(quarter.fill?.paint?.opacity).toBeCloseTo(0.25, 5);
    expect(quarter.background?.paint?.opacity).toBeCloseTo(0.25, 5);
  });
});
