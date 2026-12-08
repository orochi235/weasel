import { act, fireEvent, render, screen } from '@testing-library/react';
import { WeaselProvider } from '@weasel-js/core';
import type { Action } from '@weasel-js/routing';
import { useMemo, useRef } from 'react';
import { expect, it, vi } from 'vitest';
import { HostActions } from '../../canvas/HostActions';
import { LiteLoupe } from './LiteLoupe';
import type { LoupeLens } from './types';

/** A lite lens over a host holding a canvas whose own dispatcher zooms on the wheel, as a trial's camera does. */
function Page({ onZoom, onLens }: { onZoom: () => void; onLens: (l: LoupeLens | null) => void }) {
  const host = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const zoom = useMemo<Action[]>(
    () => [
      {
        id: 'test.zoom',
        label: 'Zoom',
        defaultBinding: { kind: 'wheel' },
        invoker: { timing: 'immediate', run: () => onZoom() },
      },
    ],
    [onZoom],
  );
  return (
    <div ref={host} data-testid="host">
      <WeaselProvider isolate>
        <HostActions hostRef={canvas} actions={zoom} />
      </WeaselProvider>
      <canvas ref={canvas} />
      <LiteLoupe hostRef={host} enabled hollow onLens={onLens} />
    </div>
  );
}

const wheel = () =>
  act(() => {
    document
      .querySelector('canvas')
      ?.dispatchEvent(new WheelEvent('wheel', { deltaY: 40, bubbles: true, cancelable: true }));
  });

it('magnifies on a wheel over a nested camera while the lens is up, and leaves it to the camera while down', () => {
  const onZoom = vi.fn();
  const onLens = vi.fn();
  render(<Page onZoom={onZoom} onLens={onLens} />);
  fireEvent.pointerMove(screen.getByTestId('host'), { clientX: 40, clientY: 25 });
  expect(onLens).toHaveBeenLastCalledWith(expect.objectContaining({ factor: 6 }));
  wheel();
  expect(onZoom).not.toHaveBeenCalled();
  const [magnified] = onLens.mock.lastCall ?? [];
  expect((magnified as LoupeLens).factor).toBeLessThan(6);
  fireEvent.pointerLeave(screen.getByTestId('host'));
  wheel();
  expect(onZoom).toHaveBeenCalledTimes(1);
});
