import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator, createTarget, type ClipBinder, type Target } from '@weasel-js/animator';
import { parseSvg } from '../index';

/** `name`'s value as the imported clip shows it at each of `times`, seeked in order. */
function played(body: string, name: string, base: number, times: number[]): number[] {
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
  let committed: unknown = base;
  const target: Target<unknown> = createTarget<unknown>({ get: () => committed, set: (v) => { committed = v; } });
  const binder: ClipBinder = { target: (n) => (n === name ? target : createTarget<unknown>({ get: () => 0, set: () => {} })) };
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, binder), autoplay: false });
  return times.map((t) => {
    timeline.seek(t);
    clock += 16;
    hosted.tick(clock);
    return target.read() as number;
  });
}

describe('a finite SMIL repeat played', () => {
  it('ends on its frozen value when seeked from inside its repeats past its end', () => {
    const body = '<rect id="r" x="0" width="10" height="10"><animate id="a" attributeName="x" from="0" to="10" dur="1s" begin="0.5s" repeatCount="3" fill="freeze"/>'
      + '<animate attributeName="width" from="10" to="20" dur="1s" begin="a.end" fill="freeze"/></rect>';
    expect(played(body, 'r.x', 0, [300, 2700, 3000, 3900, 4250, 6000])).toEqual([0, 2, 5, 10, 10, 10].map((x) => expect.closeTo(x, 5)));
  });

  it('lets go to its own value when seeked from inside its repeats past its end', () => {
    const body = '<rect id="r" x="3" width="10" height="10"><animate attributeName="x" from="0" to="10" dur="1s" repeatCount="2.5"/></rect>';
    expect(played(body, 'r.x', 3, [1500, 4000])).toEqual([5, 3].map((x) => expect.closeTo(x, 5)));
  });

  it('shows its own value again when seeked from inside its repeats back before its begin', () => {
    const body = '<rect id="r" x="3" width="10" height="10"><animate attributeName="x" from="0" to="10" dur="1s" begin="1s" repeatCount="3"/></rect>';
    expect(played(body, 'r.x', 3, [1500, 500])).toEqual([5, 3].map((x) => expect.closeTo(x, 5)));
  });
});
