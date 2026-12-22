import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { useRef, type ReactElement } from 'react';
import { useSwatchMetrics } from './swatchMetrics';

const observers: { fire: () => void; watched: Set<Element> }[] = [];
class FakeResizeObserver {
  watched = new Set<Element>();
  constructor(private readonly callback: () => void) {
    observers.push({ fire: () => this.callback(), watched: this.watched });
  }
  observe(el: Element): void { this.watched.add(el); }
  unobserve(el: Element): void { this.watched.delete(el); }
  disconnect(): void { this.watched.clear(); }
}

afterEach(() => {
  vi.unstubAllGlobals();
  observers.length = 0;
});

function Probe(): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const { leads } = useSwatchMetrics(root);
  return (
    <div ref={root}>
      <div role="group"><div data-ring-item="lead" data-testid="lead" /></div>
      <output>{leads.join()}</output>
    </div>
  );
}

function GapProbe(): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const { gap } = useSwatchMetrics(root);
  return (
    <div ref={root}>
      <div role="group"><div className="probe-ring"><button data-swatch="" /></div></div>
      <output>{gap}</output>
    </div>
  );
}

describe('useSwatchMetrics', () => {
  it('reads the gap again when an ancestor restyles it, with no commit', async () => {
    render(
      <>
        <style>{'.probe-ring { column-gap: 4px; } .roomy .probe-ring { column-gap: 9px; }'}</style>
        <div data-testid="theme"><GapProbe /></div>
      </>,
    );
    expect(screen.getByRole('status').textContent).toBe('4');
    await act(async () => { screen.getByTestId('theme').className = 'roomy'; });
    expect(screen.getByRole('status').textContent).toBe('9');
  });

  it('reads a lead again when it resizes on its own, with no commit', () => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    render(<Probe />);
    const lead = screen.getByTestId('lead');
    expect(screen.getByRole('status').textContent).toBe('0');
    expect(observers.some((o) => o.watched.has(lead))).toBe(true);
    Object.defineProperty(lead, 'offsetHeight', { configurable: true, value: 30 });
    act(() => { for (const o of observers) o.fire(); });
    expect(screen.getByRole('status').textContent).toBe('30');
  });
});
