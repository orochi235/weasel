import { describe, expect, it, vi } from 'vitest';
import { render, renderHook } from '@testing-library/react';
import { Activity, StrictMode, useLayoutEffect } from 'react';
import { useWindowEvent } from './useWindowEvent';

describe('useWindowEvent', () => {
  it('calls the latest handler, and stops on unmount', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = renderHook(({ fn }) => useWindowEvent('hashchange', fn), { initialProps: { fn: first } });
    window.dispatchEvent(new Event('hashchange'));
    rerender({ fn: second });
    window.dispatchEvent(new Event('hashchange'));
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    unmount();
    window.dispatchEvent(new Event('hashchange'));
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('drops events dispatched by layout effects in the unmount commit', () => {
    const handler = vi.fn();
    function Listener() {
      useWindowEvent('resize', handler);
      return null;
    }
    function Host({ mounted }: { mounted: boolean }) {
      useLayoutEffect(() => {
        if (!mounted) window.dispatchEvent(new Event('resize'));
      }, [mounted]);
      return mounted ? <Listener /> : null;
    }
    const { rerender } = render(<Host mounted />);
    rerender(<Host mounted={false} />);
    expect(handler).not.toHaveBeenCalled();
  });

  it('listens only while enabled', () => {
    const fn = vi.fn();
    const { rerender } = renderHook(({ on }) => useWindowEvent('popstate', fn, { enabled: on }), { initialProps: { on: false } });
    window.dispatchEvent(new Event('popstate'));
    expect(fn).not.toHaveBeenCalled();
    rerender({ on: true });
    window.dispatchEvent(new Event('popstate'));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('hears a captured event before the document does', () => {
    const order: string[] = [];
    const doc = () => order.push('document');
    document.addEventListener('pointerdown', doc, true);
    renderHook(() => useWindowEvent('pointerdown', () => order.push('window'), { capture: true }));
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    document.removeEventListener('pointerdown', doc, true);
    expect(order).toEqual(['window', 'document']);
  });

  it('delivers nothing once a commit disables it, though the old listener is still installed', () => {
    const fn = vi.fn();
    const { rerender } = renderHook(({ on }) => {
      useWindowEvent('hashchange', fn, { enabled: on });
      useLayoutEffect(() => { if (!on) window.dispatchEvent(new Event('hashchange')); }, [on]);
    }, { initialProps: { on: true } });
    rerender({ on: false });
    expect(fn).not.toHaveBeenCalled();
  });

  it('never hands one event type to the handler committed for another', () => {
    const types: string[] = [];
    const { rerender } = renderHook(({ type }: { type: 'pointerdown' | 'keydown' }) => {
      useWindowEvent(type, (event) => types.push(`${type} got ${event.type}`));
      useLayoutEffect(() => { if (type === 'keydown') window.dispatchEvent(new Event('pointerdown')); }, [type]);
    }, { initialProps: { type: 'pointerdown' as 'pointerdown' | 'keydown' } });
    rerender({ type: 'keydown' });
    expect(types).toEqual([]);
  });

  it.each([
    ['a changed type', { type: 'hashchange' }, { type: 'popstate' }],
    ['being enabled', { type: 'popstate', on: false }, { type: 'popstate' }],
  ] as const)('hears an event a layout effect dispatches in the commit of %s', (_name, before, after) => {
    const fn = vi.fn();
    const { rerender } = renderHook(({ type, on }: { type: 'hashchange' | 'popstate'; on?: boolean }) => {
      useWindowEvent(type, fn, { enabled: on });
      useLayoutEffect(() => { if (type === 'popstate' && on !== false) window.dispatchEvent(new Event(type)); }, [type, on]);
    }, { initialProps: before as { type: 'hashchange' | 'popstate'; on?: boolean } });
    rerender(after);
    expect(fn).toHaveBeenCalledOnce();
  });

  it('hears nothing while an Activity hides the caller, even when its type changes there', () => {
    const fn = vi.fn();
    function Listener({ type }: { type: 'hashchange' | 'popstate' }) {
      useWindowEvent(type, fn);
      return null;
    }
    const tree = (mode: 'visible' | 'hidden', type: 'hashchange' | 'popstate') =>
      <StrictMode><Activity mode={mode}><Listener type={type} /></Activity></StrictMode>;
    const fire = () => {
      fn.mockClear();
      for (const type of ['hashchange', 'popstate']) window.dispatchEvent(new Event(type));
      return fn.mock.calls.map(([event]) => (event as Event).type);
    };
    const { rerender } = render(tree('hidden', 'hashchange'));
    expect(fire()).toEqual([]);
    rerender(tree('visible', 'hashchange'));
    expect(fire()).toEqual(['hashchange']);
    rerender(tree('hidden', 'hashchange'));
    rerender(tree('hidden', 'popstate'));
    expect(fire()).toEqual([]);
    rerender(tree('visible', 'popstate'));
    expect(fire()).toEqual(['popstate']);
  });
});
