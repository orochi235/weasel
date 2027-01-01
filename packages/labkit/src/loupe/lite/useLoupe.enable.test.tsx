import { fireEvent, render, screen } from '@testing-library/react';
import { WeaselProvider } from '@weasel-js/core';
import { type RefObject, useRef } from 'react';
import { expect, it, vi } from 'vitest';
import { LoupeGestures } from './LoupeGestures';
import { type LoupeLens, resolveLoupe } from './types';
import { useLoupe } from './useLoupe';

function Harness({
  enabled,
  onLens,
  onColorChange,
}: {
  enabled: boolean;
  onLens?: (l: LoupeLens | null) => void;
  onColorChange?: (hex: string | null) => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null) as RefObject<HTMLElement | null>;
  const options = resolveLoupe({ onLens, onColorChange });
  const loupe = useLoupe({
    hostRef,
    enabled,
    options,
    sample: (p) => (p.x < 100 ? '#aa0000' : '#0000aa'),
  });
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

it('reports only the new aim color when reopening after a hidden pointer move', () => {
  const onColorChange = vi.fn();
  const { rerender } = render(<Harness enabled onColorChange={onColorChange} />);
  const host = screen.getByTestId('host');
  fireEvent.pointerMove(host, { clientX: 40, clientY: 25 });
  expect(onColorChange).toHaveBeenLastCalledWith('#aa0000');
  rerender(<Harness enabled={false} onColorChange={onColorChange} />);
  fireEvent.pointerMove(host, { clientX: 150, clientY: 25 });
  onColorChange.mockClear();
  rerender(<Harness enabled onColorChange={onColorChange} />);
  expect(onColorChange).toHaveBeenCalledExactlyOnceWith('#0000aa');
});
