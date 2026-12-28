import { describe, expect, it } from 'vitest';
import { linear } from '@weasel-js/geom';
import { createHostedAnimator } from './createHostedAnimator';
import type { AnimationHandle, Animator } from './types';

function host() {
  let now = 0;
  const hosted = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  hosted.tick(0);
  const advance = (ms: number): void => {
    for (const end = now + ms; now < end;) {
      now = Math.min(now + 10, end);
      hosted.tick(now);
    }
  };
  return { animator: hosted.animator, advance };
}

/** A tween that reads as the virtual ms it has played, and its handle. */
function item(animator: Animator, ms = 10_000) {
  const it = { at: 0, handle: null as unknown as AnimationHandle };
  it.handle = animator.tween({ from: 0, to: ms, ms, easing: linear, onTick: (v) => { it.at = v; } });
  return it;
}

/** Each composite, holding what `start` starts from the first frame. */
const composites = {
  stagger: (animator: Animator, start: () => AnimationHandle) => animator.stagger([0], 0, start),
  loop: (animator: Animator, start: () => AnimationHandle) => animator.loop(start),
  'stagger in a loop': (animator: Animator, start: () => AnimationHandle) =>
    animator.loop(() => animator.stagger([0], 0, start)),
  'loop in a stagger': (animator: Animator, start: () => AnimationHandle) =>
    animator.stagger([0], 0, () => animator.loop(start)),
};

describe.each(Object.entries(composites))('what plays under a %s', (_, make) => {
  const under = () => {
    const h = host();
    let child!: ReturnType<typeof item>;
    const composite = make(h.animator, () => (child = item(h.animator)).handle);
    return { ...h, composite, child };
  };

  it('runs at its own time scale times the composite\'s, whichever was set last', () => {
    for (const last of ['item', 'composite']) {
      const { advance, composite, child } = under();
      if (last === 'item') composite.setTimeScale(0.5);
      child.handle.setTimeScale(2);
      if (last === 'composite') composite.setTimeScale(0.5);
      advance(100);
      expect(child.at).toBeCloseTo(100, 6);
      expect(child.handle.timeScale()).toBe(2);
      expect(composite.timeScale()).toBe(0.5);
      composite.setTimeScale(1);
      advance(100);
      expect(child.at).toBeCloseTo(300, 6);
    }
  });

  it('stays paused through the composite\'s resume where its caller paused it', () => {
    const { advance, composite, child } = under();
    advance(100);
    child.handle.pause();
    composite.pause();
    composite.resume();
    advance(100);
    expect(child.handle.isPaused()).toBe(true);
    expect(child.at).toBeCloseTo(100, 6);
    child.handle.resume();
    advance(100);
    expect(child.at).toBeCloseTo(200, 6);
  });

  it('stays still under a paused composite though it is resumed itself', () => {
    const { advance, composite, child } = under();
    composite.pause();
    expect(child.handle.isPaused()).toBe(false);
    child.handle.pause();
    child.handle.resume();
    advance(100);
    expect(child.at).toBe(0);
    composite.resume();
    advance(100);
    expect(child.at).toBeCloseTo(100, 6);
  });

  it('plays forward again turned backward under a composite turned backward', () => {
    const { advance, composite, child } = under();
    advance(200);
    composite.setTimeScale(-1);
    advance(100);
    expect(child.at).toBeCloseTo(100, 6);
    child.handle.setTimeScale(-1);
    advance(50);
    expect(child.at).toBeCloseTo(150, 6);
  });
});

describe('an animation started under a composite already paced', () => {
  it('takes the composite\'s pace beside one its factory set', () => {
    const { animator, advance } = host();
    const items: ReturnType<typeof item>[] = [];
    const st = animator.stagger([0, 1], 100, () => {
      const one = item(animator);
      one.handle.setTimeScale(4);
      items.push(one);
      return one.handle;
    });
    st.setTimeScale(0.5);
    advance(300);
    expect(items[0]!.at).toBeCloseTo(600, 6);
    expect(items[1]!.at).toBeCloseTo(200, 6);
  });

  it('counts each composite above it once, where two ways lead to one', () => {
    const { animator, advance } = host();
    let shared!: ReturnType<typeof item>;
    const outer = animator.stagger([0, 1], 0, () => animator.stagger([0], 0, () => (shared ??= item(animator)).handle));
    outer.setTimeScale(0.5);
    advance(100);
    expect(shared.at).toBeCloseTo(50, 6);
  });

  it('is held by either of two staggers it plays under', () => {
    const { animator, advance } = host();
    const shared = item(animator);
    const a = animator.stagger([0], 0, () => shared.handle);
    const b = animator.stagger([0], 0, () => shared.handle);
    a.pause();
    b.pause();
    a.resume();
    advance(50);
    expect(shared.at).toBe(0);
    b.resume();
    a.setTimeScale(3);
    b.setTimeScale(0.5);
    advance(100);
    expect(shared.at).toBeCloseTo(150, 6);
  });

  it('is held and paced once round a ring of a stagger and a loop', () => {
    const { animator, advance } = host();
    let pass!: ReturnType<typeof item>;
    const st: AnimationHandle = animator.stagger([0, 1], 10, (i) => (i === 0
      ? item(animator).handle
      : animator.loop((n, next) => {
        if (n > 0) return st;
        next();
        return (pass = item(animator)).handle;
      })));
    advance(50);
    const at = pass.at;
    st.setTimeScale(2);
    advance(50);
    expect(pass.at).toBeCloseTo(at + 100, 6);
    st.pause();
    advance(50);
    expect(pass.at).toBeCloseTo(at + 100, 6);
    st.resume();
    advance(50);
    expect(pass.at).toBeCloseTo(at + 200, 6);
  });
});

describe('a pass still playing as its loop ends', () => {
  /** A loop of two passes, the first skipped at once, whose second ends the loop when told. */
  const skipped = () => {
    const h = host();
    let end!: () => void;
    const one = item(h.animator);
    const lp = h.animator.loop((i, next) => {
      if (i === 0) { next(); return one.handle; }
      end = next;
      return item(h.animator).handle;
    }, { count: 2 });
    return { ...h, lp, one, end: () => end() };
  };

  it('keeps the pace the loop left it as its own', () => {
    const { advance, lp, one, end } = skipped();
    one.handle.setTimeScale(3);
    lp.setTimeScale(0.5);
    advance(100);
    end();
    advance(100);
    expect(one.at).toBeCloseTo(300, 6);
    expect(one.handle.timeScale()).toBe(1.5);
  });

  it('is its own to resume where the loop was paused', () => {
    const { advance, lp, one, end } = skipped();
    lp.pause();
    end();
    advance(100);
    expect(one.at).toBe(0);
    expect(one.handle.isPaused()).toBe(true);
    one.handle.resume();
    advance(100);
    expect(one.at).toBeCloseTo(100, 6);
  });
});

describe('a timeline under a stagger', () => {
  const under = (events: { t: number; fire: () => void }[] = []) => {
    const h = host();
    const tl = h.animator.timeline({ duration: 1000, tracks: [{ kind: 'event', events }] });
    const st = h.animator.stagger([0], 0, () => tl);
    return { ...h, tl, st };
  };

  it('says what it plays at together with the stagger, and reports its own', () => {
    const { advance, tl, st } = under();
    let heard = 0;
    tl.subscribePlayback(() => { heard += 1; });
    advance(200);
    st.setTimeScale(-1);
    expect(heard).toBe(1);
    expect(tl.timeScale()).toBe(1);
    expect(tl.playsBackward()).toBe(true);
    expect(tl.advancing()).toBe(true);
    st.pause();
    expect(tl.isPaused()).toBe(false);
    expect(tl.advancing()).toBe(false);
    st.resume();
    advance(100);
    expect(tl.time()).toBeCloseTo(100, 6);
  });

  it('fires nothing while the stagger holds it', () => {
    let fired = 0;
    const { advance, tl, st } = under([{ t: 150, fire: () => { fired += 1; } }]);
    advance(100);
    st.pause();
    tl.resume();
    advance(100);
    expect(fired).toBe(0);
    st.resume();
    advance(100);
    expect(fired).toBe(1);
  });

  it('is brought back by a seek at its own pace, the stagger having ended with it', () => {
    const { advance, animator, tl, st } = under();
    tl.setTimeScale(2);
    st.setTimeScale(0.5);
    advance(1100);
    expect(animator.isActive()).toBe(false);
    tl.seek(0);
    advance(100);
    expect(tl.time()).toBeCloseTo(200, 6);
  });
});
