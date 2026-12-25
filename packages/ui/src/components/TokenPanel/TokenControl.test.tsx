import { act, fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { TokenPanel } from './TokenPanel';
import type { TokenEntry } from './tokenTypes';

const lone = (value: string, type = 'dimension'): TokenEntry[] => [{ name: '--x', type, group: 'x', value }];

describe('TokenControl', () => {
  it('edits a number too large to hold as text, keeping what was written', () => {
    renderWithIcons(<TokenPanel tokens={lone('1e309', 'number')} onChange={() => {}} />);
    expect(screen.getByRole('textbox', { name: '--x value' })).toHaveValue('1e309');
  });

  it('still offers a weight outside the nine after another is picked over it', () => {
    function Live() {
      const [value, setValue] = useState('450');
      return <TokenPanel tokens={lone(value, 'fontWeight')} onChange={([change]) => setValue(change?.value ?? '')} />;
    }
    renderWithIcons(<Live />);
    const pick = (weight: string) => {
      fireEvent.click(screen.getByRole('button', { name: /--x/ }));
      fireEvent.click(screen.getByRole('option', { name: weight }));
      expect(screen.getByRole('button', { name: /--x/ })).toHaveTextContent(weight);
    };
    pick('700');
    pick('450');
  });

  it('commits the text shown when it is typed again over hidden digits, and nothing once the value has moved on', () => {
    const onChange = vi.fn();
    const { rerender } = renderWithIcons(<TokenPanel tokens={lone('1.23456em')} onChange={onChange} />);
    const field = screen.getByRole('textbox', { name: '--x value' });
    const type = (value: string) => { act(() => field.focus()); fireEvent.input(field, { target: { value } }); };
    type('1.234');
    type('1.2346');
    act(() => field.blur());
    expect(onChange.mock.calls).toEqual([[[{ name: '--x', value: '1.2346em' }]]]);
    type('5');
    rerender(<TokenPanel tokens={lone('2.34567em')} onChange={onChange} />);
    act(() => field.blur());
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('takes an edit the field shows differently, though binary rounding reads it the same', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenPanel tokens={lone('0.00015em')} onChange={onChange} />);
    const field = screen.getByRole('textbox', { name: '--x value' });
    expect(field).toHaveValue('0.0002');
    act(() => {
      fireEvent.change(field, { target: { value: '0.0001' } });
      fireEvent.blur(field);
    });
    expect(onChange).toHaveBeenCalledWith([{ name: '--x', value: '0.0001em' }]);
  });

  it('keeps the text typed while a consumer normalizes what it writes, and shows the value again on blur', () => {
    // A consumer that trims and reads a stack's trailing comma away, as the theme editor's text-to-value conversion does.
    const normalize = (text: string) => text.split(',').map((f) => f.trim()).filter((f) => f !== '').join(', ');
    function Live() {
      const [value, setValue] = useState('Inter');
      return (
        <>
          <TokenPanel tokens={lone(value, 'fontFamily')} onChange={([change]) => setValue(normalize(change?.value ?? ''))} />
          <button type="button" onClick={() => setValue('Menlo')}>elsewhere</button>
        </>
      );
    }
    renderWithIcons(<Live />);
    const field = screen.getByRole('textbox', { name: '--x value' });
    act(() => field.focus());
    for (const text of ['Inter,', 'Inter, ', 'Inter, Open', 'Inter, Open ', 'Inter, Open Sans']) {
      fireEvent.change(field, { target: { value: text } });
      expect(field).toHaveValue(text);
    }
    fireEvent.change(field, { target: { value: 'Inter, Open Sans, ' } });
    act(() => field.blur());
    expect(field).toHaveValue('Inter, Open Sans');
    act(() => field.focus());
    fireEvent.change(field, { target: { value: 'Arial ' } });
    fireEvent.click(screen.getByRole('button', { name: 'elsewhere' }));
    expect(field).toHaveValue('Menlo');
  });
});
