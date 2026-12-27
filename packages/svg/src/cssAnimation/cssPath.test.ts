import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator, createTarget, type ClipSampledTrack } from '@weasel-js/animator';
import { boundsOfPath } from '@weasel-js/geom';
import { parseSvg, type SvgPathNode } from '../index';
import { pathDataAxes } from '../binder/smilGeometry';
import { lerpPathData } from '../smil/smilPathData';

const LINE = 'M0 0 L10 0';
const LONG = 'M0 0 L30 0';
const CURVE = 'M0 0 Q20 20 30 0';

/** `#r`'s `d` as the clip of `body` plays it at each of `times`. */
function played(css: string, times: number[], inside = ''): string[] {
  const { clip, warnings } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><style>${css}</style><path id="r" d="${LINE}">${inside}</path></svg>`);
  expect(warnings).toEqual([]);
  let committed = LINE;
  const target = createTarget<string>({ get: () => committed, set: (v) => { committed = v; }, axes: pathDataAxes(LINE, [LINE, LONG, CURVE]) });
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const timeline = hosted.animator.timeline({ ...bindClip(clip!, { target: () => target, interpolate: { 'svg-path': lerpPathData } }), autoplay: false });
  try {
    return times.map((t) => {
      timeline.seek(t);
      hosted.tick(clock += 16);
      return target.read();
    });
  } finally {
    hosted.dispose();
  }
}
const morph = (to: string, animation: string) => `@keyframes k { from { d: path("${LINE}") } to { d: path("${to}") } } #r { animation: ${animation} }`;

describe('a CSS path()', () => {
  it('is read by its tokens, on the element and in a keyframe', () => {
    for (const [css, data] of [
      ['PATH("M0 0 L20 20")', 'M0 0 L20 20'], ["path('M0 0 L20 20')", 'M0 0 L20 20'], ['path("M0 0\\20 L20 20")', 'M0 0 L20 20'],
      ['path("M0 0 \\\nL20 20")', 'M0 0 L20 20'], ['Path( EvenOdd , "M0 0 L20 20" )', 'M0 0 L20 20'],
    ]) {
      const { nodes, clip, warnings } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><style>#p { d: ${css} } @keyframes k { from { d: ${css} } to { d: path("M0 0 L5 5") } } `
        + '#r { animation: k 1s forwards }</style><path id="p" d="M0 0 L1 1"/><path id="r" d="M0 0 L2 2"/></svg>');
      expect(warnings, css).toEqual([]);
      expect(boundsOfPath((nodes[0] as SvgPathNode).path).width, css).toBe(20);
      expect((clip!.tracks[0] as ClipSampledTrack).keys[0].value, css).toBe(data);
    }
  });
});

describe('a CSS path() whose data has an error', () => {
  /** The width of a path and the first value of a keyframe where `data` is declared after a valid path 20 wide. */
  const over = (data: string) => {
    const css = `d: path("M0 0H20V20Z"); d: path("${data}")`;
    const { nodes, clip } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><style>#p { ${css} } @keyframes k { from { ${css} } to { d: path("M0 0H5V5Z") } } `
      + '#r { animation: k 1s forwards }</style><path id="p" d="M0 0H1"/><path id="r" d="M0 0H1"/></svg>');
    return [boundsOfPath((nodes[0] as SvgPathNode).path).width, (clip!.tracks[0] as ClipSampledTrack).keys[0].value];
  };

  it('leaves the declaration before it standing, on the element and in a keyframe', () => {
    for (const bad of ['M0 0H', 'M0 0L9 9 9', 'M0 0A5 5 0 2 0 9 9', 'L9 9', 'M0 0H9 bogus', 'M0 0Z9']) expect([bad, ...over(bad)]).toEqual([bad, 20, 'M0 0H20V20Z']);
    for (const good of ['M0 0h9v9z', 'M0 0a4.5 4.5 0 109 0', 'm0-0l9-.5.0.5']) expect([good, ...over(good)]).toEqual([good, 9, good]);
  });

  it('draws an attribute\'s up to it', () => {
    const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0H9V9H"/></svg>');
    expect(boundsOfPath((nodes[0] as SvgPathNode).path).width).toBe(9);
  });
});

describe('a CSS animation of d', () => {
  it('moves matching commands number by number, to where a cut leaves them', () => {
    expect(played(morph(LONG, 'k 1s linear 0.5 forwards'), [250, 500, 900])).toEqual(['M0 0 L15 0', 'M0 0 L20 0', 'M0 0 L20 0']);
    expect(played(morph(LONG, 'k 1s linear -250ms forwards'), [0, 250, 1000])).toEqual(['M0 0 L15 0', 'M0 0 L20 0', LONG]);
    expect(played(morph(LONG, 'k 1s linear -250ms paused'), [0, 900])).toEqual(['M0 0 L15 0', 'M0 0 L15 0']);
  });

  it('turns from one path to one of other commands halfway, wherever the pass is cut', () => {
    expect(played(morph(CURVE, 'k 1s linear forwards'), [250, 490, 510, 1000])).toEqual([LINE, LINE, CURVE, CURVE]);
    expect(played(morph(CURVE, 'k 1s linear 0.75 forwards'), [490, 510, 900])).toEqual([LINE, CURVE, CURVE]);
    expect(played(morph(CURVE, 'k 1s linear -250ms forwards'), [0, 240, 260, 900])).toEqual([LINE, LINE, CURVE, CURVE]);
    expect(played(morph(CURVE, 'k 1s linear reverse 0.75 forwards'), [490, 510, 900])).toEqual([CURVE, LINE, LINE]);
    expect(['-250ms', '-750ms'].map((delay) => played(morph(CURVE, `k 1s linear ${delay} paused`), [0])[0])).toEqual([LINE, CURVE]);
  });

  it('turns halfway through a SMIL pass its end cuts too', () => {
    expect(played('', [490, 510, 900], `<animate attributeName="d" values="${LINE};${CURVE}" dur="1s" end="0.75s" fill="freeze"/>`)).toEqual([LINE, CURVE, CURVE]);
  });
});
