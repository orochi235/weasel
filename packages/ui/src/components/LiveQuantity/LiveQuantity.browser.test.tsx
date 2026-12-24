import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { duration } from '@weasel-js/quantity';
import { LiveQuantity } from '@weasel-js/ui/components/LiveQuantity';
import { afterEach, expect, test, vi } from 'vitest';

afterEach(cleanup);

test('keeps the width it had once revealed when a shorter reading follows', async () => {
  const drawn = (value: number) => <LiveQuantity className="live" reading={{ value, at: 0, rate: 0 }} display={duration()} locale="en-US" />;
  const { rerender } = render(<div data-testid="panel" style={{ display: 'none' }}>{drawn(3600)}</div>);
  const panel = screen.getByTestId('panel');
  const box = panel.querySelector<HTMLElement>('.live')!;
  panel.style.display = '';
  const width = box.getBoundingClientRect().width;
  expect(width).toBeGreaterThan(0);
  await vi.waitFor(() => expect(box.style.getPropertyValue('--live-quantity-widest')).not.toBe(''));
  rerender(<div data-testid="panel" style={{ display: 'none' }}>{drawn(5)}</div>);
  expect(box.getBoundingClientRect().width).toBeCloseTo(width, 1);
});
