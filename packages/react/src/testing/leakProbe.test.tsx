import { useEffect, type ReactElement } from 'react';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { grownSince, installLeakProbe, type LeakKind, type LeakProbe } from './leakProbe';

let probe: LeakProbe;
beforeEach(() => {
  probe = installLeakProbe();
});
afterEach(() => probe.restore());

const noop = () => {};

/** Renders `ui` into a host of its own and unmounts it, taking the host (and React's root listeners) out after. */
function mountAndUnmount(ui: ReactElement): void {
  const host = document.body.appendChild(document.createElement('div'));
  render(ui, { container: host }).unmount();
  host.remove();
}

/** Mounts an effect, unmounts it, flushes, and names the kinds left grown. */
function leftBy(effect: () => void | (() => void)): LeakKind[] {
  function Host() {
    useEffect(effect, []);
    return <div />;
  }
  const before = probe.live();
  mountAndUnmount(<Host />);
  probe.flush();
  return grownSince(before, probe.live()).map((line) => line.split(' ')[0] as LeakKind);
}

describe('installLeakProbe', () => {
  it.each<[LeakKind, () => void]>([
    ['listener', () => window.addEventListener('resize', noop)],
    ['listener', () => document.body.addEventListener('click', noop, true)],
    ['interval', () => { setInterval(noop, 1000); }],
    ['timeout', () => { const again = () => setTimeout(again, 10); again(); }],
    ['frame', () => { const again = () => requestAnimationFrame(again); again(); }],
    ['resize', () => new ResizeObserver(noop).observe(document.body)],
    ['intersection', () => new IntersectionObserver(noop).observe(document.body)],
    ['mutation', () => new MutationObserver(noop).observe(document, { childList: true })],
    ['media', () => matchMedia('(min-width: 1px)').addEventListener('change', noop)],
    ['media', () => { matchMedia('(min-width: 1px)').onchange = noop; }],
    ['media', () => {
      const q = matchMedia('(min-width: 1px)');
      q.addEventListener('change', noop, true);
      q.addEventListener('change', noop, false);
      q.removeEventListener('change', noop, true);
    }],
  ])('counts a %s left behind', (kind, leak) => {
    expect(leftBy(leak)).toEqual([kind]);
  });

  it.each<[string, () => () => void]>([
    ['a removed listener', () => { window.addEventListener('resize', noop); return () => window.removeEventListener('resize', noop); }],
    ['a once listener that fired', () => { window.addEventListener('blur', noop, { once: true }); window.dispatchEvent(new Event('blur')); return noop; }],
    ['an aborted listener', () => { const ac = new AbortController(); window.addEventListener('resize', noop, { signal: ac.signal }); return () => ac.abort(); }],
    ['a listener added with an aborted signal', () => { window.addEventListener('resize', noop, { signal: AbortSignal.abort() }); return noop; }],
    ['a once listener that stopped the event', () => {
      window.addEventListener('blur', (e) => e.stopImmediatePropagation(), { once: true });
      window.dispatchEvent(new Event('blur'));
      return noop;
    }],
    ['a timeout that runs out', () => { setTimeout(noop, 60_000); return noop; }],
    ['a cleared interval', () => { const id = setInterval(noop, 10); return () => clearInterval(id); }],
    ['an interval cleared by clearTimeout', () => { const id = setInterval(noop, 10); return () => clearTimeout(id); }],
    ['a canceled frame', () => { const id = requestAnimationFrame(noop); return () => cancelAnimationFrame(id); }],
    ['a disconnected observer', () => { const o = new ResizeObserver(noop); o.observe(document.body); return () => o.disconnect(); }],
    ['a removed media listener', () => { const q = matchMedia('(x)'); q.addListener(noop); return () => q.removeListener(noop); }],
    ['a media listener whose signal aborts', () => {
      const ac = new AbortController();
      matchMedia('(x)').addEventListener('change', noop, { signal: ac.signal });
      return () => ac.abort();
    }],
    ['a cleared media onchange', () => { const q = matchMedia('(x)'); q.onchange = noop; return () => { q.onchange = null; }; }],
    ['a spent once media listener', () => {
      const q = matchMedia('(x)');
      q.addEventListener('change', noop, { once: true });
      q.dispatchEvent(new Event('change'));
      return noop;
    }],
  ])('passes %s', (_, clean) => {
    expect(leftBy(clean)).toEqual([]);
  });

  it('counts a media listener once, not again as a listener on the list', () => {
    const before = probe.live().length;
    matchMedia('(x)').addEventListener('change', noop);
    expect(probe.live().slice(before).map((r) => r.kind)).toEqual(['media']);
  });

  it('counts a listener added on window, which a jsdom environment also binds onto the global scope', () => {
    const before = probe.live().length;
    window.addEventListener('resize', noop);
    expect(probe.live().length).toBe(before + 1);
    window.removeEventListener('resize', noop);
    expect(probe.live().length).toBe(before);
  });

  it('counts a bare global addEventListener against the window, and drops it on a bare remove', () => {
    const before = probe.live().length;
    const bare = globalThis.addEventListener;
    const bareRemove = globalThis.removeEventListener;
    bare('resize', noop);
    const added = probe.live().slice(before);
    expect(added.map((r) => r.what)).toEqual(['window resize']);
    bareRemove('resize', noop);
    expect(probe.live().length).toBe(before);
  });

  it('drops a listener added on window and removed by a bare global call', () => {
    const before = probe.live().length;
    window.addEventListener('resize', noop);
    const bareRemove = globalThis.removeEventListener;
    bareRemove('resize', noop);
    expect(probe.live().length).toBe(before);
  });

  it('runs a string timer handler, whether it comes due or is flushed', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const inner = installLeakProbe();
      const heard = vi.fn();
      window.addEventListener('leak-probe-ready', heard);
      try {
        const later = setTimeout as unknown as (handler: string, ms: number) => number;
        later("window.dispatchEvent(new Event('leak-probe-ready'))", 10);
        vi.advanceTimersByTime(10);
        expect(heard).toHaveBeenCalledTimes(1);
        later("window.dispatchEvent(new Event('leak-probe-ready'))", 60_000);
        inner.flush();
        expect(heard).toHaveBeenCalledTimes(2);
      } finally {
        window.removeEventListener('leak-probe-ready', heard);
        inner.restore();
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not run a frame or a timeout canceled by one run before it in the same flush', () => {
    const late = vi.fn();
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    requestAnimationFrame(() => cancelAnimationFrame(frame));
    frame = requestAnimationFrame(late);
    setTimeout(() => clearTimeout(timer), 60_000);
    timer = setTimeout(late, 60_000);
    probe.flush();
    expect(late).not.toHaveBeenCalled();
  });

  it('takes its own once helper off a target when a once listener is removed before it fires', () => {
    const inner = installLeakProbe();
    const before = probe.live().length;
    document.addEventListener('keydown', noop, { once: true });
    document.removeEventListener('keydown', noop);
    inner.restore();
    expect(probe.live().length).toBe(before);
  });

  it('takes its abort handler off the signal when the listener is removed by hand', () => {
    const ac = new AbortController();
    const off = vi.spyOn(ac.signal, 'removeEventListener');
    document.body.addEventListener('click', noop, { signal: ac.signal });
    document.body.removeEventListener('click', noop);
    expect(off).toHaveBeenCalledWith('abort', expect.any(Function));
  });

  it('takes its own once helper off when restored before the event fires', () => {
    const inner = installLeakProbe();
    const before = probe.live().length;
    document.addEventListener('keydown', noop, { once: true });
    inner.restore();
    document.removeEventListener('keydown', noop);
    expect(probe.live().length).toBe(before);
  });

  it('takes its abort handler off the signal when restored', () => {
    const inner = installLeakProbe();
    const ac = new AbortController();
    const off = vi.spyOn(ac.signal, 'removeEventListener');
    document.body.addEventListener('click', noop, { signal: ac.signal });
    inner.restore();
    expect(off).toHaveBeenCalledWith('abort', expect.any(Function));
    document.body.removeEventListener('click', noop);
  });

  it('forgets its timers and frames when restored, so neither live nor flush reaches them', () => {
    const inner = installLeakProbe();
    const ran = vi.fn();
    setTimeout(ran, 60_000);
    requestAnimationFrame(ran);
    inner.restore();
    expect(inner.live()).toEqual([]);
    inner.flush();
    expect(ran).not.toHaveBeenCalled();
  });

  it('passes a once listener on an element that stopped the event', () => {
    expect(leftBy(() => {
      document.body.addEventListener('click', (e) => e.stopImmediatePropagation(), { once: true });
      document.body.dispatchEvent(new Event('click'));
    })).toEqual([]);
  });

  it('passes a listener on an element given an already-aborted signal', () => {
    expect(leftBy(() => { document.body.addEventListener('click', noop, { signal: AbortSignal.abort() }); })).toEqual([]);
  });

  it('passes a listener on an element whose signal aborts', () => {
    expect(leftBy(() => {
      const ac = new AbortController();
      document.body.addEventListener('click', noop, { signal: ac.signal });
      return () => ac.abort();
    })).toEqual([]);
  });

  it('names a listener that replaced one from the mount before and was left behind in its turn', () => {
    let held: (() => void) | null = null;
    const replace = () => {
      if (held) window.removeEventListener('resize', held);
      held = () => {};
      window.addEventListener('resize', held);
    };
    function Host() {
      useEffect(replace, []);
      return <div />;
    }
    mountAndUnmount(<Host />);
    const before = probe.live();
    mountAndUnmount(<Host />);
    expect(grownSince(before, probe.live())).toEqual([expect.stringMatching(/^listener 1 → 1/)]);
    if (held) window.removeEventListener('resize', held);
  });

  it('passes a listener on an element the unmount took out of the document', () => {
    function Host() {
      return <div ref={(el) => el?.addEventListener('click', noop)} />;
    }
    const before = probe.live();
    mountAndUnmount(<Host />);
    expect(grownSince(before, probe.live())).toEqual([]);
  });
});

describe('installLeakProbe in a frame', () => {
  let frame: HTMLIFrameElement;
  beforeEach(() => {
    frame = document.body.appendChild(document.createElement('iframe'));
  });
  afterEach(() => frame.remove());

  const win = () => frame.contentWindow as Window & typeof globalThis;

  it.each<[string, (w: Window & typeof globalThis) => void, LeakKind]>([
    ['its window', (w) => w.addEventListener('resize', noop), 'listener'],
    ['its document', (w) => w.document.addEventListener('keydown', noop), 'listener'],
    ['a node still in its document', (w) => w.document.body.appendChild(w.document.createElement('div')).addEventListener('click', noop), 'listener'],
    ['a timer', (w) => { w.setTimeout(noop, 60_000); }, 'timeout'],
    ['a frame', (w) => { w.requestAnimationFrame(noop); }, 'frame'],
  ])('counts a registration on %s', (_, leak, kind) => {
    probe.watch(win());
    const before = probe.live();
    leak(win());
    expect(grownSince(before, probe.live()).map((line) => line.split(' ')[0])).toEqual([kind]);
  });

  it('watches the windows it is installed with, and lets them go on restore', () => {
    const inner = installLeakProbe({ windows: [win()] });
    win().addEventListener('resize', noop);
    expect(inner.live().map((r) => r.what)).toEqual(['window (frame) resize']);
    inner.restore();
    expect(inner.live()).toEqual([]);
    win().removeEventListener('resize', noop);
  });

  it('runs a frame window\'s timers on flush, and stops counting a node taken out of its document', () => {
    probe.watch(win());
    const ran = vi.fn();
    const before = probe.live().length;
    win().setTimeout(ran, 60_000);
    const node = win().document.body.appendChild(win().document.createElement('div'));
    node.addEventListener('click', noop);
    expect(probe.live().length).toBe(before + 2);
    node.remove();
    probe.flush();
    expect(ran).toHaveBeenCalledTimes(1);
    expect(probe.live().length).toBe(before);
  });
});
