import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { useLayoutEffect } from 'react';
import { useNotified, type Notifier } from './useNotified';

function source() {
  const fns = new Set<() => void>();
  const subscribe: Notifier['subscribe'] = (fn) => { fns.add(fn); return () => { fns.delete(fn); }; };
  return { subscribe, emit: () => { for (const fn of [...fns]) fn(); }, size: () => fns.size };
}

describe('useNotified', () => {
  it('re-renders for a change made after its render and before its effect subscribed', () => {
    const s = source();
    function Reader() {
      return <span>{useNotified(s)}</span>;
    }
    function Writer() {
      useLayoutEffect(() => { s.emit(); }, []);
      return null;
    }
    render(<><Reader /><Writer /></>);
    expect(screen.getByText('1')).toBeTruthy();
    act(() => s.emit());
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('holds one subscription on the source however many readers mount and unmount', () => {
    const s = source();
    function Reader() {
      return <span>{useNotified(s)}</span>;
    }
    const view = render(<><Reader /><Reader /></>);
    expect(s.size()).toBe(1);
    view.unmount();
    expect(s.size()).toBe(1);
    expect(() => s.emit()).not.toThrow();
  });

  it('renders each change from a source that calls its newest listener first', () => {
    const fns: (() => void)[] = [];
    const s: Notifier = { subscribe: (fn) => { fns.unshift(fn); return () => { fns.splice(fns.indexOf(fn), 1); }; } };
    const emit = () => { for (const fn of [...fns]) fn(); };
    function Reader() {
      return <span>{useNotified(s)}</span>;
    }
    render(<Reader />);
    act(() => emit());
    expect(screen.getByText('1')).toBeTruthy();
  });

  it('renders on the server', () => {
    const s = source();
    function Reader() {
      return <span>{useNotified(s)}</span>;
    }
    expect(renderToString(<Reader />)).toBe('<span>0</span>');
  });
});
