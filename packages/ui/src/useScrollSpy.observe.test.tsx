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
