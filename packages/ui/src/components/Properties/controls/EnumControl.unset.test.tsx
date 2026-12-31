import { render, screen } from '@testing-library/react';
import type { PrefEnum } from '@weasel-js/prefs';
import { describe, expect, it, vi } from 'vitest';
import { prefFieldProps } from '../../Prefs/leafDrawing/prefField';
import { PropertyControl } from '../PropertyField';

const OPTIONS = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
];

describe('an unset enum shows no chosen value, whatever value rides beside it', () => {
  it('as radios', () => {
    render(<PropertyControl kind="enum" control="radio" name="Align" unset value="left" options={OPTIONS} onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Left' })).not.toBeChecked();
  });

  it('as a toggle bar', () => {
    render(<PropertyControl kind="enum" control="toggle" name="Align" unset value="left" options={OPTIONS} onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Left' })).toHaveAttribute('aria-checked', 'false');
  });

  it('as a menu', () => {
    render(<PropertyControl kind="enum" control="menu" name="Align" unset value="left" options={OPTIONS} onChange={() => {}} />);
    expect(screen.getByRole('button')).toHaveTextContent('—');
  });

  it('as a select', () => {
    render(<PropertyControl kind="enum" control="select" name="Align" unset value="left" options={OPTIONS} onChange={() => {}} />);
    expect(screen.getByRole('button')).toHaveTextContent('—');
  });
});

describe('a Prefs enum leaf whose encoding reads an absent field', () => {
  const leaf = {
    kind: 'enum',
    name: 'Style',
    description: '',
    default: 'solid',
    control: 'radio',
    encoding: { read: () => 'solid', write: (o: string) => (o === 'solid' ? undefined : o) },
    options: [
      { value: 'solid', label: 'Solid' },
      { value: 'dashed', label: 'Dashed' },
    ],
  } as unknown as PrefEnum;

  it('shows the option the encoding reads while the field is absent', () => {
    const props = prefFieldProps(leaf, { value: undefined, unset: true, setValue: vi.fn() }, 'form');
    if (props?.kind !== 'enum') throw new Error('not an enum field');
    render(<PropertyControl {...props} name="Style" />);
    expect(screen.getByRole('radio', { name: 'Solid' })).toBeChecked();
  });

  it('is unset where the encoding reads nothing', () => {
    const blank = { ...leaf, encoding: { read: () => undefined, write: (o: string) => o } } as unknown as PrefEnum;
    const props = prefFieldProps(blank, { value: undefined, unset: true, setValue: vi.fn() }, 'form');
    if (props?.kind !== 'enum') throw new Error('not an enum field');
    expect(props.unset).toBe(true);
  });

  it('a plain leaf stays unset', () => {
    const plain = { ...leaf, encoding: undefined } as unknown as PrefEnum;
    const props = prefFieldProps(plain, { value: undefined, unset: true, setValue: vi.fn() }, 'form');
    if (props?.kind !== 'enum') throw new Error('not an enum field');
    render(<PropertyControl {...props} name="Style" />);
    expect(screen.getByRole('radio', { name: 'Solid' })).not.toBeChecked();
  });
});
