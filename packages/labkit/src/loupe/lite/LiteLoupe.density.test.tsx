import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeMatchMedia } from '@weasel-js/core/testing/matchMedia';
import { useRef } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { createPixelSource } from '../sources/pixelSource';
import { LiteLoupe } from './LiteLoupe';

const dprDescriptor = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  if (dprDescriptor) Object.defineProperty(window, 'devicePixelRatio', dprDescriptor);
  else delete (window as { devicePixelRatio?: number }).devicePixelRatio;
});

function Host() {
  const ref = useRef<HTMLDivElement | null>(null);
  const canvas = document.createElement('canvas');
  const source = useRef(createPixelSource<unknown>({ source: () => canvas, onFrame: () => {} }));
  return (
    <div ref={ref} data-testid="host">
      <LiteLoupe hostRef={ref} source={source.current} enabled diameter={40} />
    </div>
  );
}

test('the lens canvas follows a density change under a still pointer', () => {
  Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
  const media = makeMatchMedia({ '(resolution: 1dppx)': true });
  vi.stubGlobal('matchMedia', media.mm);
  render(<Host />);
  fireEvent.pointerMove(screen.getByTestId('host'), { clientX: 40, clientY: 25 });
  const canvas = document.querySelector<HTMLCanvasElement>('.lk-loupe canvas.lk-loupe__canvas');
  if (!canvas) throw new Error('no lens canvas');
  expect(canvas.width).toBe(40);

  // The window moves to a 2x display; the pointer does not move.
  Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
  act(() => media.fire('(resolution: 1dppx)', false));

  expect(canvas.width).toBe(80);
});
