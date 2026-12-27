import { describe, expect, it } from 'vitest';
import type { ClipSampledTrack, ClipTimelineTrack, ClipTrack } from '@weasel-js/animator';
import { parseSvg } from '../index';
import { opacityAt } from '../smil/clipPlayed.fixture';

const FRAMES = '@keyframes in { from { opacity: 0 } to { opacity: 1 } } '
  + '@keyframes mid { from { opacity: 0 } 50% { opacity: 0.4 } to { opacity: 1 } } ';
const clipOf = (css: string) =>
  parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><style>${FRAMES}#r { animation: ${css} }</style><rect id="r" width="10" height="10" opacity="0.7"/></svg>`).clip!;

/** `#r`'s opacity under `css` at each time of `want`, played forward and then sought back through. */
function plays(css: string, want: Record<number, number>): void {
  const times = Object.keys(want).map(Number).sort((a, b) => a - b);
  const both = [...times, ...[...times].reverse()];
  const got = opacityAt(clipOf(css), both, 0.7);
  both.forEach((t, i) => expect(got[i], `${css} at ${t}, step ${i}`).toBeCloseTo(want[t], 5));
}

const keysIn = (tracks: readonly ClipTrack[]): number =>
  tracks.reduce((n, t) => n + ('timeline' in t ? keysIn((t as ClipTimelineTrack).timeline.tracks) : (t as ClipSampledTrack).keys?.length ?? 0), 0);

describe('a CSS animation at the exact times of its keyframes', () => {
  it('has already jumped where its easing jumps at its start', () => {
    plays('in 1s step-start forwards', { 0: 1, 500: 1, 1000: 1 });
    plays('in 1s steps(2, jump-both) forwards', { 0: 1 / 3, 499: 1 / 3, 500: 2 / 3, 999: 2 / 3, 1000: 1 });
    plays('in 1s steps(4, start) forwards', { 0: 0.25, 250: 0.5, 600: 0.75, 1000: 1 });
    plays('mid 1s step-start forwards', { 0: 0.4, 499: 0.4, 500: 1, 1000: 1 });
    plays('in 1s linear(0.5, 1) forwards', { 0: 0.5, 500: 0.75, 1000: 1 });
  });

  it('jumps within a backward pass just after the time a forward one does', () => {
    plays('in 1s steps(4) reverse forwards', { 0: 1, 1: 0.75, 250: 0.75, 251: 0.5, 500: 0.5, 501: 0.25, 1000: 0 });
    plays('in 1s steps(4) 2 alternate forwards', { 250: 0.25, 1250: 0.75, 1251: 0.5, 2000: 0 });
    plays('in 1s steps(4) 0.5 reverse forwards', { 250: 0.75, 251: 0.5, 499: 0.5, 500: 0.25, 900: 0.25 });
  });

  it('jumps within a linear() easing just after that time too', () => {
    // As Chromium 159 plays them, a run cut on the jump included, which has not been taken there.
    plays('in 1s linear(0, 0 50%, 1 50%, 1) reverse both', { 0: 1, 499: 1, 500: 1, 501: 0, 1000: 0 });
    plays('in 1s linear(0, 0 50%, 1 50%, 1) 2 alternate both', { 499: 0, 500: 1, 1499: 1, 1500: 1, 1501: 0 });
    plays('in 1s linear(0, 0 50%, 1 50%, 1) 0.5 reverse both', { 499: 1, 500: 1, 900: 1 });
    // One that does not end on 1 is laid out as keys of its own.
    plays('in 1s linear(0, 0.2 50%, 0.8 50%, 0.5) reverse both', { 0: 0.5, 499: 0.7994, 500: 0.8, 501: 0.1996, 1000: 0 });
  });

  it('shows the keyframe itself through the delay it fills', () => {
    plays('in 1s step-start 1s both', { 0: 0, 500: 0, 1000: 1, 2500: 1 });
    plays('in 1s step-start 1s', { 500: 0.7, 1000: 1, 2000: 0.7 });
    for (const count of ['5', 'infinite']) {
      plays(`in 1s steps(2, start) 1s ${count} backwards`, { 0: 0, 500: 0, 1000: 0.5, 1600: 1, 2000: 0.5 });
    }
    plays('in 1s step-start 1s infinite backwards, in 1s step-start 1s 0.0', { 0: 0, 500: 0, 1000: 1 });
    // Only steps hold back before the start: another easing is read there.
    plays('in 1s linear(0.5, 1) 1s both', { 0: 0.5, 500: 0.5, 1000: 0.5, 1500: 0.75 });
  });

  it('stands there where it is paused', () => {
    plays('in 1s step-start paused forwards', { 0: 1, 700: 1 });
    plays('in 1s step-start 1s paused both', { 0: 0, 1500: 0 });
    plays('mid 1s step-start -500ms paused', { 0: 1, 700: 1 });
    plays('mid 1s step-start -500ms reverse paused', { 0: 1, 700: 1 });
    plays('mid 1s step-end -500ms reverse paused', { 0: 0.4, 700: 0.4 });
  });

  it('starts a backward pass on its last keyframe, and ends it on its first', () => {
    plays('in 1s step-end reverse both', { 0: 1, 1: 0, 1000: 0 });
    plays('in 1s step-start reverse both', { 0: 1, 999: 1, 1000: 0 });
    plays('mid 1s step-start reverse both', { 0: 1, 499: 1, 500: 1, 501: 0.4, 999: 0.4, 1000: 0 });
    plays('in 1s step-start 2 alternate both', { 0: 1, 1000: 1, 1999: 1, 2000: 0 });
    plays('in 1s step-end 2 alternate both', { 0: 0, 999: 0, 1000: 1, 1001: 0, 2000: 0 });
    plays('mid 1s step-start 0.5 reverse both', { 0: 1, 499: 1, 500: 0.4, 800: 0.4 });
  });

  it('ends on what a linear() easing ends on', () => {
    plays('in 1s linear(0, 1, 0.25) forwards', { 0: 0, 250: 0.5, 500: 1, 1000: 0.25, 1500: 0.25 });
    plays('in 1s linear(0, 1, 0.25) 2 alternate forwards', { 1000: 0.25, 1500: 1, 2000: 0 });
  });
});

describe('a CSS pass cut partway', () => {
  it('keeps the steps and the linear() points of its easing', () => {
    plays('in 1s steps(4) -200ms', { 0: 0, 40: 0, 100: 0.25, 299: 0.25, 300: 0.5, 600: 0.75, 900: 0.7 });
    plays('in 1s steps(4) 1.6 forwards', { 1000: 0, 1200: 0, 1300: 0.25, 1550: 0.5, 1700: 0.5 });
    plays('in 1s linear(0, 0 50%, 1) -250ms', { 0: 0, 250: 0, 500: 0.5, 600: 0.7 });
    plays('in 1s linear(0, 0 50%, 1) 1.75 forwards', { 1500: 0, 1625: 0.25, 2000: 0.5 });
  });
});

describe('a CSS run mostly over before the document starts', () => {
  it('lays out only what is left of it', () => {
    for (const [css, want] of [
      ['in 1ms linear -1000s 1000000 forwards', { 0: 1, 500: 1 }],
      ['in 1ms linear -1000s 1000001 alternate forwards', { 0: 0, 1: 1, 500: 1 }],
      ['in 1ms linear -999.999s 1000000 forwards', { 0: 0, 1: 1 }],
      ['in 1s linear -3000.5s 3010 forwards', { 0: 0.5, 750: 0.25, 9250: 0.75, 9500: 1 }],
    ] as const) {
      expect(keysIn(clipOf(css).tracks), css).toBeLessThan(12);
      plays(css, want);
    }
  });
});
