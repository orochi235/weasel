import { afterEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { useScrollSpy } from './useScrollSpy';

afterEach(() => { vi.unstubAllGlobals(); });

function LazySection() {
  const [shown, setShown] = useState(false);
  return shown ? <section data-spy-section="two" /> : <button type="button" onClick={() => setShown(true)}>load</button>;
}

it('observes a section that mounts after the container was subscribed', async () => {
  const watched: Element[] = [];
  vi.stubGlobal('ResizeObserver', class {
    observe(el: Element) { watched.push(el); }
    disconnect() { watched.length = 0; }
  });
  function Spy() {
    const ref = useRef<HTMLDivElement | null>(null);
    const spy = useScrollSpy({ rootRef: ref, ids: ['one', 'two'] });
    return (
      <div ref={ref}>
        <section data-spy-section="one" />
        <LazySection />
        <output>{spy.active ?? 'none'}</output>
      </div>
    );
  }
  render(<Spy />);
  fireEvent.click(screen.getByRole('button', { name: 'load' }));
  await act(async () => { await Promise.resolve(); });
  expect(watched).toContain(document.querySelector('[data-spy-section="two"]'));
});

function RemountSpy() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [n, setN] = useState(0);
  useScrollSpy({ rootRef: ref, ids: ['one'] });
  return (
    <div ref={ref}>
      <section key={n} data-spy-section="one" />
      <button type="button" onClick={() => setN((v) => v + 1)}>remount</button>
    </div>
  );
}

it('stops observing a section that unmounts while the container stays', async () => {
  const watched = new Set<Element>();
  vi.stubGlobal('ResizeObserver', class {
    observe(el: Element) { watched.add(el); }
    unobserve(el: Element) { watched.delete(el); }
    disconnect() { watched.clear(); }
  });
  render(<RemountSpy />);
  const first = document.querySelector('[data-spy-section="one"]');
  fireEvent.click(screen.getByRole('button', { name: 'remount' }));
  await act(async () => { await Promise.resolve(); });
  const second = document.querySelector('[data-spy-section="one"]');
  expect(second).not.toBe(first);
  expect(watched).toContain(second);
  expect(watched).not.toContain(first);
});
