import { fireEvent, render, screen } from '@testing-library/react';
import { WeaselProvider } from '@weasel-js/core';
import { type RefObject, useRef } from 'react';
import { expect, it, vi } from 'vitest';
import { LoupeGestures } from './LoupeGestures';
import { type LoupeLens, resolveLoupe } from './types';
import { useLoupe } from './useLoupe';

function Harness({ enabled, onLens }: { enabled: boolean; onLens: (l: LoupeLens | null) => void }) {
  const hostRef = useRef<HTMLDivElement | null>(null) as RefObject<HTMLElement | null>;
  const options = resolveLoupe({ onLens });
  const loupe = useLoupe({ hostRef, enabled, options });
  return (
    <div ref={hostRef as RefObject<HTMLDivElement | null>} data-testid="host">
      <WeaselProvider isolate>
        <LoupeGestures hostRef={hostRef} input={loupe.input} peekKey={null} />
      </WeaselProvider>
    </div>
  );
}

it('opens a lens enabled under a still pointer where the pointer is, reporting no earlier aim', () => {
  const onLens = vi.fn();
  const { rerender } = render(<Harness enabled={false} onLens={onLens} />);
  fireEvent.pointerMove(screen.getByTestId('host'), { clientX: 150, clientY: 100 });
  expect(onLens).not.toHaveBeenCalled();
  rerender(<Harness enabled onLens={onLens} />);
  expect(onLens).toHaveBeenCalledTimes(1);
  expect(onLens).toHaveBeenCalledWith(expect.objectContaining({ center: { x: 150, y: 100 } }));
});
