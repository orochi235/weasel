import { describe, it, expect, vi } from 'vitest';
import { createToastQueue, holdRegion, racQueueOf, toast, defaultToastQueue } from './queue';

describe('ToastQueue', () => {
  it('adds toasts with grade, title, description', () => {
    const q = createToastQueue();
    q.add('warn', 'SVG import', { description: '3 elements skipped' });
    const visible = racQueueOf(q).visibleToasts;
    expect(visible).toHaveLength(1);
    expect(visible[0].content).toEqual({
      title: 'SVG import',
      description: '3 elements skipped',
      grade: 'warn',
    });
  });

  it('defaults to an 8s timeout and honors ttlMs null as sticky', () => {
    // RAC's underlying ToastState queue unshifts new toasts, so
    // visibleToasts is newest-first: 'sticky' (added last) is index 0,
    // 'timed' (added first) is index 1.
    const q = createToastQueue();
    q.add('info', 'timed');
    q.add('info', 'sticky', { ttlMs: null });
    const [sticky, timed] = racQueueOf(q).visibleToasts;
    expect(timed.timer).toBeDefined();
    expect(timed.timeout).toBe(8000);
    expect(sticky.timer).toBeUndefined();
  });

  it('keeps a toast whose ttlMs is Infinity or past the longest timer as sticky', () => {
    const q = createToastQueue();
    q.add('info', 'endless', { ttlMs: Infinity });
    q.add('info', 'long', { ttlMs: 2 ** 31 });
    q.add('info', 'longest', { ttlMs: 2 ** 31 - 1 });
    const [longest, long, endless] = racQueueOf(q).visibleToasts;
    expect(endless.timer).toBeUndefined();
    expect(long.timer).toBeUndefined();
    expect(longest.timeout).toBe(2 ** 31 - 1);
  });

  it('throws a RangeError for a ttlMs that is NaN, 0 or negative', () => {
    const q = createToastQueue();
    for (const ttlMs of [NaN, 0, -1]) {
      expect(() => q.add('info', 'bad', { ttlMs })).toThrow(RangeError);
    }
    expect(racQueueOf(q).visibleToasts).toHaveLength(0);
  });

  it('replaces an earlier toast with the same id', () => {
    const q = createToastQueue();
    q.add('info', 'first', { id: 'save-status' });
    q.add('success', 'second', { id: 'save-status' });
    const visible = racQueueOf(q).visibleToasts;
    expect(visible).toHaveLength(1);
    expect(visible[0].content.title).toBe('second');
  });

  it('clear() empties the queue', () => {
    const q = createToastQueue();
    q.add('info', 'a');
    q.add('info', 'b');
    q.clear();
    expect(racQueueOf(q).visibleToasts).toHaveLength(0);
  });

  it('toast() convenience writes to the default queue by grade', () => {
    try {
      toast('plain');
      toast.warn('low');
      toast.danger('bad');
      const visible = racQueueOf(defaultToastQueue).visibleToasts;
      // RAC's underlying ToastState queue unshifts new toasts, so the most
      // recently added toast is visibleToasts[0] (newest-on-top stacking).
      expect(visible.map((t) => t.content.grade)).toEqual(['danger', 'warn', 'info']);
    } finally {
      defaultToastQueue.clear();
    }
  });

  it('prunes keysById on close, so re-adding the same id fires one notification, not a stale-close extra', () => {
    const q = createToastQueue();
    q.add('info', 'first', { id: 'save-status' });
    racQueueOf(q).close(racQueueOf(q).visibleToasts[0].key);
    const notify = vi.fn();
    racQueueOf(q).subscribe(notify);
    q.add('info', 'second', { id: 'save-status' });
    expect(notify).toHaveBeenCalledTimes(1); // pre-fix: 2 (stale close + add)
    expect(racQueueOf(q).visibleToasts).toHaveLength(1);
  });

  it('dismiss(id) closes the toast previously added with that id', () => {
    const q = createToastQueue();
    q.add('info', 'first', { id: 'save-status' });
    q.dismiss('save-status');
    expect(racQueueOf(q).visibleToasts).toHaveLength(0);
  });

  it('dismiss(id) is a no-op when no toast with that id is live', () => {
    const q = createToastQueue();
    q.add('info', 'first', { id: 'save-status' });
    expect(() => q.dismiss('missing')).not.toThrow();
    expect(racQueueOf(q).visibleToasts).toHaveLength(1);
  });
});

describe('view-transition wrapping', () => {
  // jsdom has no startViewTransition, so every other test in this file
  // exercises the synchronous fallback path implicitly. lib.dom types the
  // method as always-present, so mocking/removing it needs the cast.
  const vtDoc = document as unknown as {
    startViewTransition?: (cb: () => void) => { finished: Promise<void>; ready: Promise<void> };
  };

  it('wraps queue updates in document.startViewTransition when available', async () => {
    const startViewTransition = vi.fn((cb: () => void) => {
      cb();
      return { finished: Promise.resolve(), ready: Promise.resolve() };
    });
    vtDoc.startViewTransition = startViewTransition;
    const q = createToastQueue();
    const release = holdRegion(q, () => undefined, () => document);
    try {
      q.add('info', 'animated');
      expect(startViewTransition).toHaveBeenCalledTimes(1);
      // The update ran inside the transition callback, not before it.
      expect(racQueueOf(q).visibleToasts).toHaveLength(1);
      // Marker class is held while the transition runs…
      expect(document.documentElement.classList.contains('wzl-toast-vt')).toBe(true);
      // …and released once `finished` settles.
      await Promise.resolve().then(() => {});
      await new Promise((r) => setTimeout(r, 0));
      expect(document.documentElement.classList.contains('wzl-toast-vt')).toBe(false);
    } finally {
      release();
      delete vtDoc.startViewTransition;
    }
  });

  it('uses the portal document and leaves its app transition running', async () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const portal = frame.contentDocument!;
    const start = vi.fn((cb: () => void) => {
      cb();
      return { finished: Promise.resolve(), ready: Promise.resolve() };
    });
    const q = createToastQueue();
    Object.defineProperty(portal, 'startViewTransition', { value: start });
    Object.defineProperty(portal, 'activeViewTransition', { configurable: true, value: {} });
    const release = holdRegion(q, () => undefined, () => portal);
    try {
      q.add('info', 'During route change');
      expect(start).not.toHaveBeenCalled();
      expect(racQueueOf(q).visibleToasts).toHaveLength(1);
      Reflect.deleteProperty(portal, 'activeViewTransition');
      q.add('info', 'After route change');
      expect(start).toHaveBeenCalledTimes(1);
      expect(portal.documentElement.classList.contains('wzl-toast-vt')).toBe(true);
      expect(document.documentElement.classList.contains('wzl-toast-vt')).toBe(false);
      await Promise.resolve();
      expect(portal.documentElement.classList.contains('wzl-toast-vt')).toBe(false);
    } finally {
      release();
      frame.remove();
    }
  });

  it('starts no transition for a queue no region shows, so it cannot cut short another', () => {
    const startViewTransition = vi.fn((cb: () => void) => {
      cb();
      return { finished: Promise.resolve(), ready: Promise.resolve() };
    });
    vtDoc.startViewTransition = startViewTransition;
    try {
      const q = createToastQueue();
      q.add('info', 'unseen');
      expect(startViewTransition).not.toHaveBeenCalled();
      expect(document.documentElement.classList.contains('wzl-toast-vt')).toBe(false);
      expect(racQueueOf(q).visibleToasts).toHaveLength(1);
    } finally {
      delete vtDoc.startViewTransition;
    }
  });

  it('leaves no unhandled rejection when the transition fails, and still releases the marker class', async () => {
    const failed = new Error('a subscriber threw');
    const seen: unknown[] = [];
    const onUnhandled = (reason: unknown) => { seen.push(reason); };
    process.on('unhandledRejection', onUnhandled);
    vtDoc.startViewTransition = (cb: () => void) => {
      cb();
      const finished = Promise.reject(failed);
      const ready = Promise.reject(failed);
      return { finished, ready };
    };
    const q = createToastQueue();
    const release = holdRegion(q, () => undefined, () => document);
    try {
      q.add('info', 'animated');
      await new Promise((r) => setTimeout(r, 0));
      expect(seen).toEqual([]);
      expect(document.documentElement.classList.contains('wzl-toast-vt')).toBe(false);
    } finally {
      release();
      process.off('unhandledRejection', onUnhandled);
      delete vtDoc.startViewTransition;
    }
  });

  it('skips the view transition under prefers-reduced-motion', () => {
    const startViewTransition = vi.fn((cb: () => void) => {
      cb();
      return { finished: Promise.resolve(), ready: Promise.resolve() };
    });
    vtDoc.startViewTransition = startViewTransition;
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));
    const q = createToastQueue();
    const release = holdRegion(q, () => undefined, () => document);
    try {
      q.add('info', 'instant');
      expect(startViewTransition).not.toHaveBeenCalled();
      expect(racQueueOf(q).visibleToasts).toHaveLength(1);
    } finally {
      release();
      delete vtDoc.startViewTransition;
      vi.unstubAllGlobals();
    }
  });
});
