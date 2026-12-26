import { bindClip, createHostedAnimator, createTarget, type Clip } from '@weasel-js/animator';

/** `#r`'s opacity as the clip plays it at each of `times`, `own` what it shows unanimated; every other element's
 *  tracks bound to a target of their own. */
export function opacityAt(clip: Clip, times: number[], own = 1): number[] {
  let committed = own;
  const target = createTarget<number>({ get: () => committed, set: (v) => { committed = v; } });
  const elsewhere = createTarget<number>({ get: () => 1, set: () => {} });
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const timeline = hosted.animator.timeline({ ...bindClip(clip, { target: (name) => (name.startsWith('r.') ? target : elsewhere) }), autoplay: false });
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
