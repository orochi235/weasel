import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import { createScene, type NodeId, type PoseComposition, type RectPose } from '@weasel-js/core';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from '../index';
import { opacityAt } from '../smil/clipPlayed.fixture';

const RAMPS = '@keyframes in { from { opacity: 0 } to { opacity: 1 } } @keyframes out { from { opacity: 1 } to { opacity: 0.2 } } '
  + '@keyframes low { from { opacity: 0 } to { opacity: 0.1 } } ';
const doc = (css: string, body = '<rect id="r" width="10" height="10" opacity="0.5"/>') =>
  `<svg xmlns="http://www.w3.org/2000/svg"><style>${RAMPS}#r { ${css} }</style>${body}</svg>`;

/** `#r`'s opacity under `css` at each time of `want`, played forward and then sought back through. */
function plays(css: string, want: Record<number, number>): void {
  const { clip, warnings } = parseSvg(doc(css));
  expect(warnings).toEqual([]);
  const times = Object.keys(want).map(Number);
  const got = opacityAt(clip!, [...times, ...[...times].reverse()], 0.5);
  [...times, ...[...times].reverse()].forEach((t, i) => expect(got[i], `${css} at ${t}, step ${i}`).toBeCloseTo(want[t], 5));
}

describe('several CSS animations of one property', () => {
  it('shows the earlier through the delay of the later, and again after its end', () => {
    plays('animation: in 1s linear, out 1s linear 1s forwards', { 0: 0, 500: 0.5, 1000: 1, 1500: 0.6, 2000: 0.2, 2500: 0.2 });
    plays('animation: in 2s linear forwards, out 500ms linear 500ms', { 250: 0.125, 750: 0.6, 1000: 0.5, 1500: 0.75, 2000: 1, 2600: 1 });
    plays('animation: in 500ms linear, out 500ms linear 1s', { 250: 0.5, 750: 0.5, 1250: 0.6, 1600: 0.5 });
  });

  it('covers the earlier by the later in the list, whichever starts first', () => {
    plays('animation: in 1s linear 500ms, out 1s linear', { 250: 0.8, 750: 0.4, 1000: 0.5, 1250: 0.75, 1700: 0.5 });
    plays('animation: in 1s linear, out 1s linear 1s both', { 500: 1, 1500: 0.6, 2500: 0.2 });
  });

  it('shows one running forever around a later one, and a later one forever after it', () => {
    plays('animation: in 400ms linear infinite, out 1s linear 1s', { 100: 0.25, 500: 0.25, 1500: 0.6, 2100: 0.25, 9900: 0.75 });
    plays('animation: in 1s linear, out 400ms linear 500ms infinite', { 250: 0.25, 600: 0.8, 4600: 0.8 });
    plays('animation: in 100ms linear 20, out 500ms linear 750ms', { 250: 0.5, 1000: 0.6, 1330: 0.3, 1950: 0.5, 2100: 0.5 });
  });

  it('adds one onto whichever shows beneath it, the last pass of a repeated one included', () => {
    const css = (list: string, by: string) => `animation: ${list}; animation-composition: ${by}`;
    plays(css('in 100ms linear 10, low 2s linear', 'replace, add'), { 250: 0.5125, 970: 0.7485, 1500: 0.575, 2100: 0.5 });
    plays(css('in 1s linear forwards, out 500ms linear 250ms, low 1s linear forwards', 'replace, replace, add'), { 100: 0.11, 500: 0.65, 900: 0.99, 1200: 1.1 });
  });

  it('takes a transform back up where a later one of other functions lets go', () => {
    const parsed = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><style>@keyframes a { from { transform: translate(0, 0) } to { transform: translate(100px, 0) } } '
      + '@keyframes b { from { transform: scale(1) } to { transform: scale(3) } } #r { animation: a 2s linear forwards, b 500ms linear 500ms }</style>'
      + '<rect id="r" x="-5" y="-5" width="10" height="10" transform="translate(7 0)"/></svg>');
    expect(parsed.warnings).toEqual([]);
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const drafts = svgNodesToKitDrafts(parsed, () => 'n');
    for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
    let clock = 0;
    const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
    const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts)), autoplay: false });
    const shown = (t: number) => {
      timeline.seek(t);
      hosted.tick(clock += 16);
      const pose = (scene.overrides.read('n' as NodeId)?.pose ?? scene.get('n' as NodeId)!.pose) as SvgDraftPose;
      return [pose.x + pose.width / 2, pose.transform?.[0] ?? 1];
    };
    for (const [t, x, scale] of [[250, 12.5, 1], [750, 0, 2], [1500, 75, 1], [2500, 100, 1], [750, 0, 2]]) {
      const got = shown(t);
      expect(got[0], `x at ${t}`).toBeCloseTo(x, 4);
      expect(got[1], `scale at ${t}`).toBeCloseTo(scale, 4);
    }
    hosted.dispose();
  });
});

describe('a CSS animation of no duration', () => {
  it('shows its last value past its delay where it fills forwards, its first before where it fills backwards', () => {
    plays('animation: in 0s forwards', { 0: 1, 500: 1 });
    plays('animation: out 0s 500ms both', { 250: 1, 600: 0.2 });
    plays('animation: out 0s 500ms backwards', { 250: 1, 600: 0.5 });
    plays('animation: out 0s 500ms forwards', { 250: 0.5, 600: 0.2 });
    plays('animation: in 0s linear 1.25 alternate forwards', { 0: 0.75 });
    plays('animation: in 0s infinite reverse forwards', { 0: 0 });
    // Web Animations: where the current iteration is infinity, the direction is forwards, alternating or not.
    plays('animation: in 0s infinite alternate forwards', { 0: 1 });
    plays('animation: in 0s infinite alternate-reverse forwards', { 0: 1 });
    expect(parseSvg(doc('animation: in 0s')).clip).toBeUndefined();
  });

  it('stacks as any other does', () => {
    plays('animation: in 1s linear, out 0s 500ms forwards', { 250: 0.25, 600: 0.2, 1200: 0.2 });
  });
});

describe('a paused CSS animation', () => {
  it('stands at its time 0', () => {
    plays('animation: in 1s linear infinite paused', { 0: 0, 700: 0 });
    plays('animation: in 1s linear -2.25s infinite alternate; animation-play-state: paused', { 0: 0.25, 700: 0.25 });
    plays('animation: in 1s linear -250ms paused', { 0: 0.25, 5000: 0.25 });
    plays('animation: out 1s linear 1s backwards paused', { 0: 1, 5000: 1 });
    plays('animation: out 1s linear -3s forwards paused', { 0: 0.2, 5000: 0.2 });
    for (const css of ['in 1s 1s forwards paused', 'in 1s -3s paused']) expect(parseSvg(doc(`animation: ${css}`)).clip).toBeUndefined();
  });

  it('pauses the animation its place in the list names, over or under the others', () => {
    plays('animation: in 1s linear -500ms, out 1s linear 500ms; animation-play-state: paused, running', { 250: 0.5, 1000: 0.6, 2000: 0.5 });
  });
});

describe('a CSS animation whose element has no value the clip can hold', () => {
  it('lets its target go through the delay, sought back to from the end it fills', () => {
    // An image's `width: auto` is a size of the image's own.
    const { clip } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><style>@keyframes k { from { width: 1px } to { width: 3px } } #r { animation: k 1s linear 1s forwards }</style>'
      + '<image id="r" height="10" href="data:image/png;base64,AAAA"/></svg>');
    const got = opacityAt(clip!, [500, 1500, 5000, 500, 1500, 0], 77);
    [77, 2, 3, 77, 2, 77].forEach((v, i) => expect(got[i], `step ${i}`).toBeCloseTo(v, 5));
  });
});
