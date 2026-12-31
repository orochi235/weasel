import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { Paint } from '@weasel-js/paint';
import type { PrefPaint } from '@weasel-js/prefs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithIcons } from '../../../testing/withIcons';
import { PropertyField } from '../../Properties/PropertyField';
import { prefFieldProps } from './prefField';

afterEach(cleanup);

const SOLID: Paint = { color: '#336699', opacity: 0.4 };
const GRADIENT: Paint = {
  kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, units: 'bounds', opacity: 0.4,
  stops: [{ offset: 0, color: '#ff0000ff' }, { offset: 1, color: '#0000ffff' }],
};

function open(value: Paint, control: 'swatch' | 'inline', alpha?: boolean) {
  const leaf: PrefPaint = { kind: 'paint', name: 'Fill', description: '', default: null, ...(alpha === undefined ? {} : { alpha }) };
  const setValue = vi.fn();
  const props = prefFieldProps(leaf, { value, setValue });
  if (props?.kind !== 'paint') throw new Error('not a paint field');
  renderWithIcons(<PropertyField {...props} control={control} label="Fill" />);
  if (control === 'swatch') fireEvent.click(screen.getByRole('button', { name: /Fill/ }));
  return setValue;
}

// A gradient's stops have opacity sliders of their own, under other names.
const opacity = () => screen.queryByRole('slider', { name: 'Fill opacity' });

describe.each(['swatch', 'inline'] as const)('a paint leaf drawn as %s', (control) => {
  it.each([['solid', SOLID], ['gradient', GRADIENT]])('offers the opacity of a %s only where the leaf has alpha', (_kind, paint) => {
    open(paint, control, true);
    expect(opacity()).toHaveValue('40');
    for (const alpha of [undefined, false]) {
      cleanup();
      open(paint, control, alpha);
      expect(screen.getByRole('radiogroup', { name: 'Paint kind' })).toBeInTheDocument();
      expect(opacity()).toBeNull();
    }
  });

  it('keeps an opacity it does not offer through an edit', () => {
    const solid = open(SOLID, control);
    const color = document.querySelector('input[type=color]')!;
    fireEvent.input(color, { target: { value: '#445566' } });
    fireEvent.blur(color);
    expect(solid).toHaveBeenLastCalledWith({ color: '#445566', opacity: 0.4 });
    cleanup();
    const gradient = open(GRADIENT, control);
    const stop = screen.getByLabelText('Stop 1');
    fireEvent.input(stop, { target: { value: '#00ff00' } });
    fireEvent.blur(stop);
    expect(gradient.mock.lastCall![0]).toMatchObject({ kind: 'linear-gradient', opacity: 0.4 });
  });
});
