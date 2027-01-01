import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PropertyControl, PropertyField } from '../PropertyField';

import type { PropertyEnumFieldProps } from '../controls/fieldTypes';
import { PropertyReadout } from './PropertyReadout';

afterEach(cleanup);

const noop = () => {};
const shown = (name: string) => screen.getByRole('status', { name }).textContent;

describe('a read-only field', () => {
  it('draws each kind as the words its control would show', () => {
    render(
      <>
        <PropertyControl kind="number" name="Width" value={12.5} step={0.5} unit="px" readOnly onChange={noop} />
        <PropertyControl kind="boolean" name="Snap" value={false} readOnly onChange={noop} />
        <PropertyControl kind="enum" name="Align" value="c" options={[{ value: 'l', label: 'Left' }, { value: 'c', label: 'Center' }]} readOnly onChange={noop} />
        <PropertyControl kind="color" name="Tint" value="#ff0000" readOnly onChange={noop} />
        <PropertyControl kind="paint" name="Fill" value={{ color: '#00ff00' }} readOnly onChange={noop} />
        <PropertyControl kind="string" name="Title" value="" readOnly onChange={noop} />
      </>,
    );
    expect(shown('Width')).toBe('12.5px');
    expect(shown('Snap')).toBe('Off');
    expect(shown('Align')).toBe('Center');
    expect(shown('Tint')).toBe('#ff0000');
    expect(shown('Fill')).toBe('#00ff00');
    expect(shown('Title')).toBe('—');
    expect(screen.queryByRole('spinbutton')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('draws a word unit as the editable field draws it', () => {
    const { container: field } = render(<PropertyControl kind="number" name="Area" value={3} unit="m2" onChange={noop} />);
    const { container: readout } = render(<PropertyControl kind="number" name="Area" value={3} unit="m2" readOnly onChange={noop} />);
    const unitOf = (root: HTMLElement) => root.querySelector('[data-wzl-subordinate]')?.innerHTML.replace(/ class="[^"]*"/g, '');
    expect(unitOf(readout)).toBe(unitOf(field));
  });

  it('draws an unset switch as the dash, not Off', () => {
    render(<PropertyControl kind="boolean" name="Snap" value={undefined} readOnly onChange={noop} />);
    expect(shown('Snap')).toBe('—');
  });

  it('says Mixed for values that disagree', () => {
    render(<PropertyControl kind="number" name="Width" value={undefined} mixed readOnly onChange={noop} />);
    expect(shown('Width')).toBe('Mixed');
  });

  it('draws a slider as its value too, and its row’s label names it', () => {
    render(<PropertyField kind="number" control="slider" label="Blur" value={4} readOnly onChange={noop} />);
    expect(screen.queryByRole('slider')).toBeNull();
    expect(screen.getByLabelText('Blur').tagName).toBe('OUTPUT');
  });

  it('draws a color whose alpha is held apart with that alpha', () => {
    render(<PropertyControl kind="color" name="Tint" value="#ff0000" alpha={0.5} readOnly onChange={noop} />);
    expect(shown('Tint')).toBe('#ff000080');
    const swatch = screen.getByRole('status', { name: 'Tint' }).querySelector('[aria-hidden]') as HTMLElement;
    expect(swatch.style.getPropertyValue('--readout-swatch')).toBe('#ff000080');
  });

  it('draws an unset field of any kind as the dash, not the value it was passed', () => {
    render(
      <>
        <PropertyControl kind="color" name="Tint" value="#ff0000" unset readOnly onChange={noop} />
        <PropertyControl kind="number" name="Width" value={12} unset readOnly onChange={noop} />
        <PropertyControl kind="string" name="Title" value="Hi" unset readOnly onChange={noop} />
      </>,
    );
    expect(shown('Tint')).toBe('—');
    expect(shown('Width')).toBe('—');
    expect(shown('Title')).toBe('—');
  });

  it('draws a typed number with every place its field shows, and a slider by its step', () => {
    render(
      <>
        <PropertyControl kind="number" name="Ratio" value={0.5} readOnly onChange={noop} />
        <PropertyControl kind="number" name="Half" value={0.25} step={0.5} readOnly onChange={noop} />
        <PropertyControl kind="number" name="Blur" control="slider" value={0.5} readOnly onChange={noop} />
      </>,
    );
    expect(shown('Ratio')).toBe('0.5');
    expect(shown('Half')).toBe('0.25');
    expect(shown('Blur')).toBe('1');
  });

  it('names a font weight as its select does', () => {
    render(<PropertyControl kind="font-weight" name="Weight" value={700} readOnly onChange={noop} />);
    expect(shown('Weight')).toBe('700 Bold');
  });
});


it('accepts typed enum fields and can display an enum without an edit handler', () => {
  const align: PropertyEnumFieldProps<'left' | 'right'> = {
    kind: 'enum',
    value: 'right',
    options: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }],
    onChange: (_next) => {},
  };
  render(<><PropertyReadout {...align} name="Align" /><PropertyReadout kind="boolean" value={true} name="Snap" /></>);
  expect(shown('Align')).toBe('Right');
  expect(shown('Snap')).toBe('On');
});

it('shows the font picker’s fallback label for an unavailable family', () => {
  render(
    <>
      <PropertyControl kind="font-family" name="Editable family" value="Unavailable Test Family" onChange={noop} />
      <PropertyReadout kind="font-family" name="Family" value="Unavailable Test Family" />
    </>,
  );
  expect(shown('Family')).toMatch(/^Unavailable Test Family — not loaded/);
  expect(screen.getByRole('button').textContent).toContain(shown('Family'));
});
