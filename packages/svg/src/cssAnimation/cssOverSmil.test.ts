import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import { createScene, type PoseComposition, type RectPose } from '@weasel-js/core';
import { boundsOfPath } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from '../index';

const SLIDE = '@keyframes k { from { transform: translateX(100px) } to { transform: translateX(200px) } } ';

/** Where `#r`, drawn at 0 0, is moved to along x at rest and then at each of `times`, played forward and sought back. */
function xAt(css: string, times: number[], inside = '', attrs = ''): { rest: number; at: number[]; back: number[]; warnings: readonly string[] } {
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><style>${SLIDE}#r { ${css} }</style><rect id="r" x="-5" y="-5" width="10" height="10" ${attrs}>${inside}</rect></svg>`);
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const drafts = svgNodesToKitDrafts(parsed, () => 'n');
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  const x = () => {
    const path = scene.overrides.read('n' as NodeId)?.path;
    if (path) return boundsOfPath(path).x + boundsOfPath(path).width / 2;
    const pose = (scene.overrides.read('n' as NodeId)?.pose ?? scene.get('n' as NodeId)!.pose) as SvgDraftPose;
    return Math.round((pose.x + pose.width / 2) * 1e4) / 1e4 + 0;
  };
  const rest = x();
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts)), autoplay: false });
  const shown = (t: number) => {
    timeline.seek(t);
    hosted.tick(clock += 16);
    return x();
  };
  const at = times.map(shown);
  const back = [...times].reverse().map(shown).reverse();
  hosted.dispose();
  return { rest, at, back, warnings: parsed.warnings };
}

describe('a CSS transform animation of an element whose CSS sets a transform', () => {
  it('stands at that transform until it starts', () => {
    const endless = xAt('transform: translateX(40px); animation: k 1s linear 500ms infinite', [0, 250, 750, 1750], '', 'transform="translate(7 0)"');
    expect(endless).toEqual({ rest: 40, at: [40, 40, 125, 125], back: [40, 40, 125, 125], warnings: [] });
    expect(xAt('transform: translateX(40px); animation: k 1s linear 500ms infinite backwards', [250, 750]).at).toEqual([100, 125]);
    expect(xAt('transform: translateX(40px); animation: k 1s linear 500ms', [250, 750, 2000]).at).toEqual([40, 125, 40]);
  });

  it('moves a shape that transform collapses', () => {
    expect(xAt('transform: scale(0); animation: k 1s linear 1s', [500, 1500, 2500])).toMatchObject({ at: [0, 150, 0], back: [0, 150, 0], warnings: [] });
  });
});

describe('a CSS transform animation over a SMIL one', () => {
  const smil = (attrs: string) => `<animateTransform attributeName="transform" type="translate" ${attrs}/>`;
  const LATE = smil('from="10" to="20" begin="2s" dur="1s" fill="freeze"');
  const WHOLE = smil('from="10" to="50" dur="4s" fill="freeze"');

  it('moves the element while it applies, and gives it back to SMIL after', () => {
    const { at, back, warnings } = xAt('animation: k 1s linear', [500, 1500, 2500, 5000], LATE, 'transform="translate(7 0)"');
    expect([at, back, warnings]).toEqual([[150, 7, 15, 20], [150, 7, 15, 20], []]);
  });

  it('leaves its delay to SMIL unless it fills it, and the time after its end unless it fills that', () => {
    const times = [500, 1500, 3000, 5000];
    const plays = (css: string) => {
      const { at, back } = xAt(css, times, WHOLE);
      expect(back, css).toEqual(at);
      return at;
    };
    expect(plays('animation: k 1s linear 1s')).toEqual([15, 150, 40, 50]);
    expect(plays('animation: k 1s linear 1s backwards')).toEqual([100, 150, 40, 50]);
    expect(plays('animation: k 1s linear 1s forwards')).toEqual([15, 150, 200, 200]);
    expect(plays('animation: k 1s linear 1s both')).toEqual([100, 150, 200, 200]);
    expect(plays('animation: k 1s linear 1s infinite')).toEqual([15, 150, 100, 100]);
    expect(plays('animation: k 200ms linear 1s 4')).toEqual([15, 150, 40, 50]);
  });

  it('shows the element\'s own CSS transform where it does not apply, which covers SMIL\'s', () => {
    const own = 'transform: translateX(40px); animation: k 1s linear 1s';
    expect(xAt(own, [500, 1500, 3000, 5000], WHOLE)).toMatchObject({ rest: 40, at: [40, 150, 40, 40], back: [40, 150, 40, 40] });
    expect(xAt(`${own} infinite`, [500, 1500, 2250], WHOLE)).toMatchObject({ rest: 40, at: [40, 150, 125], back: [40, 150, 125] });
  });

  it('is carried by a motion around it', () => {
    expect(xAt('animation: k 1s linear', [500, 3000], `${WHOLE}<animateMotion path="M1000 0H1100" dur="4s" fill="freeze"/>`).at).toEqual([1162.5, 1115]);
  });

  it('is reported where it takes up what SMIL shows', () => {
    expect(xAt('animation: k 1s linear; animation-composition: add', [0], WHOLE).warnings).toHaveLength(1);
  });
});
