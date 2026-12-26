import { describe, expect, it } from 'vitest';
import type { ClipTrack } from '@weasel-js/animator';
import { parseSvg } from '../index';
import { opacityAt } from '../smil/clipPlayed.fixture';

const doc = (css: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg"><style>${css}</style>${body}</svg>`;

/** How many keys `tracks` hold, nested timelines' included. */
const keyCount = (tracks: readonly ClipTrack[]): number => tracks.reduce((n, t) =>
  n + (t.kind === 'sampled' ? t.keys.length : t.kind === 'timeline' ? keyCount(t.timeline.tracks) : 0), 0);

const FADE = '@keyframes f { from { opacity: 0 } to { opacity: 1 } } ';
const RECT = '<rect id="r" width="10" height="10" opacity="0.5"/>';
const OTHER = '<rect id="s" width="10" height="10"/>';

describe('a CSS animation running forever on a period of its own', () => {
  it('loops in a nested timeline beside one on another period', () => {
    const parsed = parseSvg(doc(`${FADE}#r { animation: f 1s linear infinite } #s { animation: f 700ms linear infinite }`, RECT + OTHER));
    expect(parsed.warnings).toEqual([]);
    expect(parsed.clip?.duration).toBeNull();
    expect(parsed.clip?.tracks[0]).toMatchObject({ kind: 'timeline', at: 0, loop: true, timeline: { duration: 1000 } });
    const got = opacityAt(parsed.clip!, [250, 1250, 2500, 9750], 0.5);
    [0.25, 0.25, 0.5, 0.75].forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
  });

  it('shows the element\'s own value through its delay, or its first where it fills backwards', () => {
    const none = parseSvg(doc(`${FADE}#r { animation: f 1s linear 500ms infinite }`, RECT));
    const back = parseSvg(doc(`${FADE}#r { animation: f 1s linear 500ms infinite both }`, RECT));
    const times = [250, 750, 2750];
    [0.5, 0.25, 0.25].forEach((v, i) => expect(opacityAt(none.clip!, times, 0.5)[i]).toBeCloseTo(v, 6));
    [0, 0.25, 0.25].forEach((v, i) => expect(opacityAt(back.clip!, times, 0.5)[i]).toBeCloseTo(v, 6));
  });
});

describe('a CSS animation with a finite iteration count', () => {
  it('loops its periods in a nested timeline rather than laying each out', () => {
    const parsed = parseSvg(doc(`${FADE}#r { animation: f 100ms linear 200ms 50.5 alternate }`, RECT));
    expect(parsed.warnings).toEqual([]);
    expect(keyCount(parsed.clip!.tracks)).toBeLessThan(20);
    // Forward on even passes, backward on odd, the last cut halfway; then the element's own value.
    const times = [100, 230, 1230, 1330, 5170, 5230, 5250, 6000];
    const want = [0.5, 0.3, 0.3, 0.7, 0.3, 0.3, 0.5, 0.5];
    const got = opacityAt(parsed.clip!, times, 0.5);
    want.forEach((v, i) => expect(got[i], `t=${times[i]}`).toBeCloseTo(v, 6));
  });

  it('holds its first value through its delay and its last after, where it fills both ways', () => {
    const parsed = parseSvg(doc(`${FADE}#r { animation: f 100ms linear 200ms 40 both }`, RECT));
    const got = opacityAt(parsed.clip!, [100, 250, 4130, 4300], 0.5);
    [0, 0.5, 0.3, 1].forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
  });

  it('starts a negative delay partway into its run', () => {
    const parsed = parseSvg(doc(`${FADE}#r { animation: f 100ms linear -250ms 30 }`, RECT));
    expect(keyCount(parsed.clip!.tracks)).toBeLessThan(20);
    const got = opacityAt(parsed.clip!, [0, 20, 2700, 2749, 2800], 0.5);
    [0.5, 0.7, 0.5, 0.99, 0.5].forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
  });

  it('eases a pass it cuts short, at either end, along the part of its curve it runs', () => {
    // A cut pass is 2.5's last, from 200 ms; a negative delay cuts the first, 30 ms in.
    const cut = parseSvg(doc(`${FADE}#r { animation: f 100ms ease-in 2.5 }`, RECT));
    expect(opacityAt(cut.clip!, [230], 0.5)[0]).toBeCloseTo(easeIn(0.3), 4);
    const early = parseSvg(doc(`${FADE}#r { animation: f 100ms ease-in -30ms 2 }`, RECT));
    const got = opacityAt(early.clip!, [10, 40], 0.5);
    [easeIn(0.4), easeIn(0.7)].forEach((v, i) => expect(got[i]).toBeCloseTo(v, 4));
  });
});

/** CSS's `ease-in`, cubic-bezier(0.42, 0, 1, 1), at `x` of its time. */
function easeIn(x: number): number {
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (at(0.42, 1, mid) < x) lo = mid;
    else hi = mid;
  }
  return at(0, 1, (lo + hi) / 2);
}
