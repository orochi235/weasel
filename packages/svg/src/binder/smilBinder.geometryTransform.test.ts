import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import { createScene, type PoseComposition, type RectPose } from '@weasel-js/core';
import { boundsOfPath } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from '../index';

/** An animation running on past the others, so a seek past them commits what they leave. */
const LATER = '<rect id="later" width="1" height="1"><animate attributeName="x" from="0" to="1" dur="3s"/></rect>';

/** `body` parsed, drafted and bound; `drawnAt(ms)` is the box rect `r` is drawn in with the clip seeked there, and
 *  `stored()` the box its document pose holds. */
function play(body: string) {
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}${LATER}</svg>`);
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let n = 0;
  const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts)), autoplay: false });
  const id = drafts.find((d) => d.source === 'r')!.id as NodeId;
  const box = (p: RectPose) => ({ x: p.x, y: p.y, width: p.width, height: p.height });
  const drawnAt = (ms: number) => {
    timeline.seek(ms);
    clock += 16;
    hosted.tick(clock);
    const shown = scene.overrides.read(id);
    if (shown?.path) return box(boundsOfPath(shown.path) as RectPose);
    return box((shown?.pose as RectPose | undefined) ?? scene.get(id)!.pose);
  };
  return { drawnAt, stored: () => box(scene.get(id)!.pose) };
}

const near = (b: { x: number; y: number; width: number; height: number }) =>
  ({ x: expect.closeTo(b.x, 5), y: expect.closeTo(b.y, 5), width: expect.closeTo(b.width, 5), height: expect.closeTo(b.height, 5) });

describe('svgClipBinder on an element whose geometry and transform both animate', () => {
  const body = '<rect id="r" x="0" y="0" width="10" height="10">'
    + '<animate attributeName="width" from="10" to="20" dur="1s" fill="freeze"/>'
    + '<animateTransform attributeName="transform" type="translate" from="0 0" to="30 0" dur="1s" fill="freeze"/></rect>';

  it('draws the animated width where the animated translate puts it, as a browser does', () => {
    const { drawnAt } = play(body);
    expect(drawnAt(500)).toEqual(near({ x: 15, y: 0, width: 15, height: 10 }));
    expect(drawnAt(250)).toEqual(near({ x: 7.5, y: 0, width: 12.5, height: 10 }));
  });

  it('commits both, the width at the translated place', () => {
    const { drawnAt, stored } = play(body);
    drawnAt(500);
    expect(drawnAt(1500)).toEqual(near({ x: 30, y: 0, width: 20, height: 10 }));
    expect(stored()).toEqual(near({ x: 30, y: 0, width: 20, height: 10 }));
  });

  it('keeps a translate that ended first when the width commits after it', () => {
    const { drawnAt, stored } = play('<rect id="r" x="0" y="0" width="10" height="10">'
      + '<animate attributeName="width" from="10" to="20" dur="2s" fill="freeze"/>'
      + '<animateTransform attributeName="transform" type="translate" from="0 0" to="30 0" dur="1s" fill="freeze"/></rect>');
    expect(drawnAt(1500)).toEqual(near({ x: 30, y: 0, width: 17.5, height: 10 }));
    drawnAt(2500);
    expect(stored()).toEqual(near({ x: 30, y: 0, width: 20, height: 10 }));
  });

  it('scrubs back to the start from a committed end', () => {
    const { drawnAt } = play(body);
    drawnAt(1500);
    expect(drawnAt(500)).toEqual(near({ x: 15, y: 0, width: 15, height: 10 }));
  });
});
