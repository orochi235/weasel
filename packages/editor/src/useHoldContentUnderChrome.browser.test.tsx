import { cleanup, render } from '@testing-library/react';
import type { View } from '@weasel-js/geom';
import { useRef, useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { useHoldContentUnderChrome } from './useHoldContentUnderChrome';

afterEach(cleanup);

function Strip({ width, added }: { width: number; added: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, scale: { x: 1, y: 1 } });
  useHoldContentUnderChrome(ref, setView, added ? 'tool character' : 'tool');
  return (
    <div style={{ width, transform: 'scale(1, 0.8)' }}>
      <div ref={ref} data-testid="strip">
        <div style={{ display: 'flex', flexWrap: 'wrap' }}>
          <div style={{ width: 70, height: 20 }} />
          <div style={{ width: 70, height: 20 }} />
        </div>
        {added && <div style={{ height: 40 }} />}
      </div>
      <output>{view.y}</output>
    </div>
  );
}

it('compensates for a new row when the existing row wraps in the same commit', () => {
  const { getByTestId, getByRole, rerender } = render(<Strip width={160} added={false} />);
  expect(getByTestId('strip').offsetHeight).toBe(20);
  rerender(<Strip width={100} added />);
  expect(getByTestId('strip').offsetHeight).toBe(80);
  expect(getByRole('status').textContent).toBe('40');
});
