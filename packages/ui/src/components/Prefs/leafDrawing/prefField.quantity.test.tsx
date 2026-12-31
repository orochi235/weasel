import { fireEvent, render, screen } from '@testing-library/react';
import { pref } from '@weasel-js/prefs';
import { METRIC_MM } from '@weasel-js/quantity';
import { describe, expect, it, vi } from 'vitest';
import { PropertyField } from '../../Properties/PropertyField';
import { prefFieldProps, type PrefFieldState } from './prefField';

const margin = pref.quantity('Margin', { value: 12, unit: 'mm' }, METRIC_MM, { min: 0, max: 100 });

function field(state: Partial<PrefFieldState>) {
  const setValue = vi.fn();
  const props = prefFieldProps(margin, { value: undefined, setValue, ...state });
  if (props?.kind !== 'quantity') throw new Error('not a quantity field');
  return { props, setValue };
}

describe('a quantity leaf', () => {
  it('stores a typed number in the unit it is held in', () => {
    const { props, setValue } = field({ value: { value: 3, unit: 'cm' } });
    render(<PropertyField {...props} label="Margin" />);
    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '4' } });
    fireEvent.blur(input);
    expect(setValue).toHaveBeenLastCalledWith({ value: 4, unit: 'cm' });
  });

  it('keeps the length when another unit is picked', () => {
    const { props, setValue } = field({ value: { value: 30, unit: 'mm' } });
    props.onUnitChange('cm');
    expect(setValue).toHaveBeenLastCalledWith({ value: 3, unit: 'cm' });
  });

  it('measures its default in the unit picked where nothing is held', () => {
    const { props, setValue } = field({ value: undefined, unset: true });
    props.onUnitChange('cm');
    expect(setValue).toHaveBeenLastCalledWith({ value: 1.2, unit: 'cm' });
  });

  it('gives each node of a mixed selection its own length in the unit picked', () => {
    const held: unknown[] = [{ value: 10, unit: 'mm' }, { value: 2, unit: 'cm' }];
    let after: unknown[] = [];
    const { props } = field({ mixed: true, update: (fn) => { after = held.map((v) => fn(v)); } });
    expect(props.unit).toBeUndefined();
    props.onUnitChange('cm');
    expect(after).toEqual([{ value: 1, unit: 'cm' }, { value: 2, unit: 'cm' }]);
  });
});
