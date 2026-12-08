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
