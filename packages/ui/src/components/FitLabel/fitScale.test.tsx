import { act, render } from '@testing-library/react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { FitLabel, FitScope, useFitScale, useFitScope } from './FitLabel';
import { ScaleStage, sharedScale, type ScaleFit } from './fitScale';

describe('sharedScale', () => {
  it('is the smallest scale any shared fit needs', () => {
    expect(sharedScale([{ scale: 1, shared: true }, { scale: 0.85, shared: true }, { scale: 0.92, shared: true }], 0.6)).toBe(0.85);
  });

  it('floors at the minimum and never passes full size', () => {
    expect(sharedScale([{ scale: 1, shared: true }, { scale: 0.4, shared: true }], 0.6)).toBe(0.6);
    expect(sharedScale([{ scale: 1.6, shared: true }], 0.6)).toBe(1);
  });

  it('leaves out a fit that sizes itself, and is null with none shared', () => {
    expect(sharedScale([{ scale: 0.9, shared: true }, { scale: 0.7, shared: false }], 0.6)).toBe(0.9);
    expect(sharedScale([{ scale: 0.7, shared: false }, null], 0.6)).toBeNull();
  });

  it('resolves a million fits without overflowing the call stack', () => {
    const fits = Array.from({ length: 1_000_000 }, (_, i) => ({ scale: i === 9 ? 0.5 : 0.9, shared: true }));
    expect(sharedScale(fits, 0.1)).toBe(0.5);
  });
});

function Member({ fit, heard }: { fit: ScaleFit; heard: (fit: ScaleFit) => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const scale = useFitScale();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!scale || !el) return;
    scale.join(String(fit.scale), { el, measure: () => fit, onFit: heard });
    return () => scale.leave(String(fit.scale));
  }, [scale, fit, heard]);
  return <span ref={ref} />;
}

function Scope({ min, children }: { min: number; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const fit = useFitScope(ref, { scale: { min, property: '--test-scale' } });
  return <div ref={ref} data-testid="scope"><FitScope value={fit}>{children}</FitScope></div>;
}

function Plain({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  return <div ref={ref}><FitScope value={useFitScope(ref)}>{children}</FitScope></div>;
}

const scaleOf = (el: HTMLElement) => el.style.getPropertyValue('--test-scale');

describe('useFitScope with a scale stage', () => {
  it('publishes the smallest shared scale on its element before paint, and tells each member its fit', () => {
    const heard = vi.fn();
    const { getByTestId } = render(
      <Scope min={0.6}>
        <Member fit={{ scale: 0.9, shared: true }} heard={heard} />
        <Member fit={{ scale: 0.75, shared: true }} heard={heard} />
        <Member fit={{ scale: 0.5, shared: false }} heard={heard} />
      </Scope>,
    );
    expect(scaleOf(getByTestId('scope'))).toBe('0.75');
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it('moves the shared scale when the host changes under the same ref', () => {
    const fit = { scale: 0.75, shared: true };
    const heard = vi.fn();
    function Swappable({ swap }: { swap: boolean }) {
      const ref = useRef<HTMLDivElement>(null);
      const scope = useFitScope(ref, { scale: { min: 0.6, property: '--test-scale' } });
      return <>
        <div key={String(swap)} ref={ref} data-testid="host" />
        <FitScope value={scope}><Member fit={fit} heard={heard} /></FitScope>
      </>;
    }
    const { getByTestId, rerender } = render(<Swappable swap={false} />);
    const old = getByTestId('host');
    expect(scaleOf(old)).toBe('0.75');
    rerender(<Swappable swap />);
    expect([scaleOf(old), scaleOf(getByTestId('host'))]).toEqual(['', '0.75']);
  });

  it('re-resolves when a member leaves, and drops the property once none is shared', () => {
    const heard = vi.fn();
    const tree = (members: ScaleFit[]) => (
      <Scope min={0.6}>{members.map((f) => <Member key={f.scale} fit={f} heard={heard} />)}</Scope>
    );
    const { getByTestId, rerender } = render(tree([{ scale: 0.9, shared: true }, { scale: 0.7, shared: true }]));
    expect(scaleOf(getByTestId('scope'))).toBe('0.7');
    rerender(tree([{ scale: 0.9, shared: true }]));
    expect(scaleOf(getByTestId('scope'))).toBe('0.9');
    rerender(tree([]));
    expect(scaleOf(getByTestId('scope'))).toBe('');
  });

  it('tells its members their fits again when the floor moves', () => {
    const heard = vi.fn();
    const fit = { scale: 0.5, shared: true };
    const { getByTestId, rerender } = render(<Scope min={0.6}><Member fit={fit} heard={heard} /></Scope>);
    expect(scaleOf(getByTestId('scope'))).toBe('0.6');
    heard.mockClear();
    rerender(<Scope min={0.4}><Member fit={fit} heard={heard} /></Scope>);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(scaleOf(getByTestId('scope'))).toBe('0.5');
  });

  it('measures its members again when a font loads in the document it is drawn in, not the opener\'s', () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const popout = frame.contentDocument!;
    const fonts = new EventTarget();
    Object.defineProperty(popout, 'fonts', { value: fonts, configurable: true });
    const fit = { scale: 0.9, shared: true };
    const measure = vi.fn(() => fit);
    function Measured() {
      const ref = useRef<HTMLSpanElement>(null);
      const scale = useFitScale();
      useLayoutEffect(() => {
        if (!scale || !ref.current) return;
        scale.join('m', { el: ref.current, measure, onFit: () => {} });
        return () => scale.leave('m');
      }, [scale]);
      return <span ref={ref} />;
    }
    const { unmount } = render(<Scope min={0.6}><Measured /></Scope>, { container: popout.body.appendChild(popout.createElement('div')) });
    try {
      const before = measure.mock.calls.length;
      act(() => { fonts.dispatchEvent(new Event('loadingdone')); });
      expect(measure.mock.calls.length).toBeGreaterThan(before);
    } finally {
      unmount();
      frame.remove();
    }
  });

  it('starts its stage when given scale options after mounting, and ends it when they go', () => {
    function Toggled({ scale }: { scale?: { min: number; property: string } }) {
      const ref = useRef<HTMLDivElement>(null);
      const fit = useFitScope(ref, scale ? { scale } : {});
      return <div ref={ref} data-testid="scope"><FitScope value={fit}><Member fit={{ scale: 0.8, shared: true }} heard={() => {}} /></FitScope></div>;
    }
    const { getByTestId, rerender } = render(<Toggled />);
    expect(scaleOf(getByTestId('scope'))).toBe('');
    rerender(<Toggled scale={{ min: 0.6, property: '--test-scale' }} />);
    expect(scaleOf(getByTestId('scope'))).toBe('0.8');
    rerender(<Toggled />);
    expect(scaleOf(getByTestId('scope'))).toBe('');
  });

  it('is passed on by a nested scope that runs none, and absent outside one', () => {
    const seen: (boolean | null)[] = [];
    function Probe() {
      const scale = useFitScale();
      const [once] = useState(() => scale !== null);
      seen.push(once);
      return null;
    }
    render(<><Probe /><Plain><Probe /></Plain><Scope min={0.6}><Plain><Probe /></Plain></Scope></>);
    expect(seen.slice(0, 3)).toEqual([false, false, true]);
  });
});

it('leaves an outer scope settled when its nested scale stage publishes a fit', async () => {
  const overflows = vi.fn(() => false);
  function Outer({ scale }: { scale: number }) {
    const ref = useRef<HTMLDivElement>(null);
    const fit = useFitScope(ref, { overflows });
    return <div ref={ref}><FitScope value={fit}>
      <Scope min={0.6}>
        <FitLabel forms={['Tracking', 'Track']} />
        <Member fit={{ scale, shared: true }} heard={() => {}} />
      </Scope>
    </FitScope></div>;
  }
  const { getByTestId, rerender } = render(<Outer scale={0.8} />);
  await act(async () => {});
  const calls = overflows.mock.calls.length;
  await act(async () => rerender(<Outer scale={0.7} />));
  expect(scaleOf(getByTestId('scope'))).toBe('0.7');
  expect(overflows).toHaveBeenCalledTimes(calls);
});

describe('ScaleStage', () => {
  /** A stage on its own element, with a ResizeObserver whose deliveries the test makes. */
  function staged(min = 0.1, scope = document.createElement('div')) {
    let deliver: (entries: ResizeObserverEntry[]) => void = () => {};
    const observe = vi.fn();
    const unobserve = vi.fn();
    vi.stubGlobal('ResizeObserver', class {
      constructor(cb: (entries: ResizeObserverEntry[]) => void) { deliver = cb; }
      observe = observe;
      unobserve = unobserve;
      disconnect() {}
    });
    const stage = new ScaleStage('--s', min);
    const members: HTMLElement[] = [];
    onTestFinished(() => {
      stage.detach();
      members.forEach((el) => el.remove());
    });
    stage.attach(scope);
    vi.unstubAllGlobals();
    const layout = (el: HTMLElement, width: number) => {
      el.style.width = `${width}px`;
      if (!el.isConnected) document.body.append(el);
      vi.spyOn(el, 'getClientRects').mockReturnValue({ length: 1 } as DOMRectList);
      Object.defineProperty(el, 'clientWidth', { value: Math.round(width), configurable: true });
      Object.defineProperty(el, 'offsetWidth', { value: Math.round(width), configurable: true });
    };
    const resize = (el: HTMLElement, width: number) => {
      layout(el, width);
      deliver([{ target: el, contentRect: { width, height: 0 } } as unknown as ResizeObserverEntry]);
    };
    const member = (id: string, measure: () => ScaleFit | null, wholePx = false) => {
      const el = document.createElement('span');
      members.push(el);
      stage.join(id, { el, measure, wholePx, onFit: () => {} });
      return el;
    };
    return { stage, member, layout, resize, observe, unobserve, published: () => scope.style.getPropertyValue('--s') };
  }

  it('publishes a scale no larger than the one that fits, and no smaller than its floor', () => {
    const { stage, member, published } = staged(0.6);
    member('tight', () => ({ scale: 0.6668, shared: true }));
    stage.flush();
    expect(published()).toBe('0.666');
    const floored = staged(0.66666);
    floored.member('narrow', () => ({ scale: 0.5, shared: true }));
    floored.stage.flush();
    expect(floored.published()).toBe('0.66666');
  });

  it('refits every member sharing a room and observes it until the last leaves', () => {
    const { stage, member, resize, unobserve } = staged();
    const first = vi.fn(() => ({ scale: 0.8, shared: true }));
    const second = vi.fn(() => ({ scale: 0.9, shared: true }));
    const el = member('first', first);
    stage.join('second', { el, measure: second, onFit: () => {} });
    stage.flush();
    resize(el, 100);
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([2, 2]);
    stage.leave('second');
    expect(unobserve).not.toHaveBeenCalled();
    resize(el, 80);
    expect(first).toHaveBeenCalledTimes(3);
    stage.leave('first');
    expect(unobserve).toHaveBeenCalledWith(el);
  });

  it('fits a member again when its room changed before the first observation came', () => {
    const { stage, member, resize, published } = staged();
    let fit: ScaleFit = { scale: 0.9, shared: true };
    const el = member('m', () => fit);
    stage.flush();
    expect(published()).toBe('0.9');
    fit = { scale: 0.7, shared: true };
    resize(el, 70);
    expect(published()).toBe('0.7');
  });

  it('measures a member once for a font that moves its box by less than a pixel, and again when the box moves after', async () => {
    const page = document.implementation.createHTMLDocument();
    const faces = [{ status: 'loading' }];
    const fonts = Object.assign(new EventTarget(), { forEach: faces.forEach.bind(faces) });
    Object.defineProperty(page, 'fonts', { value: fonts });
    const { stage, member, layout, resize, observe, unobserve } = staged(0.1, page.createElement('div'));
    const measure = vi.fn(() => ({ scale: 0.8, shared: true }));
    const el = member('m', measure);
    stage.flush();
    resize(el, 40);
    measure.mockClear();
    observe.mockClear();

    layout(el, 40.3);
    faces[0]!.status = 'loaded';
    fonts.dispatchEvent(new Event('loadingdone'));
    await Promise.resolve();
    expect(measure).toHaveBeenCalledTimes(1);
    expect(unobserve).toHaveBeenCalledWith(el);
    expect(observe).toHaveBeenCalledWith(el);
    resize(el, 40.3);
    expect(measure).toHaveBeenCalledTimes(1);
    resize(el, 40.4);
    expect(measure).toHaveBeenCalledTimes(2);
  });

  it('remeasures a fractional resize before the first observation after a font load', async () => {
    const fonts = new EventTarget();
    const page = document.implementation.createHTMLDocument();
    Object.defineProperty(page, 'fonts', { value: fonts });
    const { stage, member, layout, resize } = staged(0.1, page.createElement('div'));
    const measure = vi.fn(() => ({ scale: 0.8, shared: true }));
    const el = member('m', measure);
    layout(el, 100.4);
    stage.flush();
    resize(el, 100.4);
    fonts.dispatchEvent(new Event('loadingdone'));
    await Promise.resolve();
    expect(measure).toHaveBeenCalledTimes(2);
    resize(el, 100.2);
    expect(measure).toHaveBeenCalledTimes(3);
  });

  it('measures a whole-px member again only when a size it reads changed, reading no computed style', () => {
    const { stage, member, layout, resize } = staged();
    const measure = vi.fn(() => ({ scale: 0.8, shared: true }));
    const el = member('m', measure, true);
    layout(el, 100.4);
    const styles = vi.spyOn(window, 'getComputedStyle');
    onTestFinished(() => styles.mockRestore());
    stage.flush();
    expect(styles).not.toHaveBeenCalled();
    resize(el, 100.2);
    expect(measure).toHaveBeenCalledTimes(1);
    resize(el, 90);
    expect(measure).toHaveBeenCalledTimes(2);
  });

  it('remeasures when a newly loaded face replaces one already measured', async () => {
    const page = document.implementation.createHTMLDocument();
    const faces = [{ status: 'loaded' }];
    const fonts = Object.assign(new EventTarget(), { forEach: faces.forEach.bind(faces) });
    Object.defineProperty(page, 'fonts', { value: fonts });
    const { stage, member } = staged(0.1, page.createElement('div'));
    const measure = vi.fn(() => ({ scale: 0.8, shared: true }));
    member('m', measure);
    stage.flush();
    faces.splice(0, 1, { status: 'loaded' });
    fonts.dispatchEvent(new Event('loadingdone'));
    await Promise.resolve();
    expect(measure).toHaveBeenCalledTimes(2);
  });

  it('does the same where the document cannot list its font faces', async () => {
    const fonts = new EventTarget();
    const page = document.implementation.createHTMLDocument();
    Object.defineProperty(page, 'fonts', { value: fonts });
    const { stage, member, layout, resize, observe } = staged(0.1, page.createElement('div'));
    const measure = vi.fn(() => ({ scale: 0.8, shared: true }));
    const el = member('m', measure);
    stage.flush();
    resize(el, 7.2);
    const before = measure.mock.calls.length;
    observe.mockClear();
    layout(el, 6.5);
    fonts.dispatchEvent(new Event('loadingdone'));
    await Promise.resolve();
    expect(measure).toHaveBeenCalledTimes(before + 1);
    // Observed afresh, so the observation that follows comes whether or not the font moved the size.
    expect(observe).toHaveBeenCalledWith(el);
    resize(el, 6.5);
    expect(measure).toHaveBeenCalledTimes(before + 1);
    resize(el, 6.8);
    expect(measure).toHaveBeenCalledTimes(before + 2);
  });

  it('lets go of the scale a member needed once it can no longer be measured', () => {
    const { stage, member, resize, published } = staged();
    let hidden: ScaleFit | null = { scale: 0.5, shared: true };
    const el = member('hidden', () => hidden);
    member('shown', () => ({ scale: 1, shared: true }));
    stage.flush();
    resize(el, 100);
    expect(published()).toBe('0.5');
    hidden = null;
    resize(el, 0);
    expect(published()).toBe('1');
  });
});

it('skips a fit if another member removed its recipient during delivery', () => {
  const stage = new ScaleStage('--test-scale', 0.6);
  const measure = () => ({ scale: 0.8, shared: true });
  const onFit = vi.fn();
  stage.join('a', { el: document.createElement('span'), measure, onFit: () => stage.leave('b') });
  stage.join('b', { el: document.createElement('span'), measure, onFit });
  stage.flush();
  expect(onFit).not.toHaveBeenCalled();
});
