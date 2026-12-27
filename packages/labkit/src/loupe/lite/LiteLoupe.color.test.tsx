import { fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { LensSource } from '../sources/lensSource';
import { LiteLoupe, type LiteLoupeProps } from './LiteLoupe';

afterEach(() => vi.restoreAllMocks());

/** A source answering `color` everywhere. */
function colored(color: string): LensSource<unknown> {
  return {
    kind: 'live',
    produces: 'dom',
    label: () => color,
    status: () => true,
    subscribe: () => () => {},
    sample: () => color,
    attach: () => ({ update: () => {}, detach: () => {} }),
  };
}

function Host(props: Omit<LiteLoupeProps, 'hostRef'>) {
  const ref = useRef<HTMLDivElement | null>(null);
  return (
    <div ref={ref} data-testid="host">
      <LiteLoupe hostRef={ref} enabled {...props} />
    </div>
  );
}

const host = () => screen.getByTestId('host');

it('reports no color once its source is taken away under a still pointer', () => {
  const onColorChange = vi.fn();
  const red = colored('#ff0000');
  const { rerender } = render(<Host source={red} onColorChange={onColorChange} />);
  fireEvent.pointerMove(host(), { clientX: 40, clientY: 25 });
  expect(onColorChange).toHaveBeenLastCalledWith('#ff0000');
  rerender(<Host onColorChange={onColorChange} />);
  expect(onColorChange).toHaveBeenLastCalledWith(null);
});

it('picks the host’s own color in a square lens’s rounded-off corner, and the lens’s just inside it', () => {
  const onPick = vi.fn();
  // Dark near the host's corner, light where the lens maps a point near its middle.
  const source: LensSource<unknown> = {
    ...colored('#ffffff'),
    sample: (p) => (p.x < 10 && p.y < 10 ? '#000001' : '#ffffff'),
  };
  const place = () => ({ center: { x: 100, y: 100 }, width: 200, height: 200 });
  render(
    <>
      <style>{'.lk-loupe--square { border-radius: 20px }'}</style>
      <Host source={source} shape="square" place={place} dropping onPick={onPick} />
    </>,
  );
  // The host's own radius is not what the bubble is drawn with.
  host().style.setProperty('--wzl-radius-sm', '0px');
  const click = (x: number, y: number) => {
    const at = { button: 0, pointerId: 1, clientX: x, clientY: y };
    fireEvent.pointerMove(host(), at);
    fireEvent.pointerDown(host(), at);
    fireEvent.pointerUp(host(), at);
    fireEvent.click(host(), at);
  };
  click(1, 1);
  expect(onPick).toHaveBeenLastCalledWith('#000001');
  click(15, 1);
  expect(onPick).toHaveBeenLastCalledWith('#ffffff');
});

it('picks at a tap’s own point with no hover before it', () => {
  const onPick = vi.fn();
  const source: LensSource<unknown> = {
    ...colored('#ffffff'),
    sample: (p) => (p.x < 10 && p.y < 10 ? '#000001' : '#ffffff'),
  };
  render(<Host source={source} enabled={false} dropping onPick={onPick} />);
  const at = { button: 0, pointerId: 1, clientX: 5, clientY: 5 };
  fireEvent.pointerDown(host(), at);
  fireEvent.pointerUp(host(), at);
  fireEvent.click(host(), at);
  expect(onPick).toHaveBeenLastCalledWith('#000001');
});
