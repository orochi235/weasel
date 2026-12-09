import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { Checkbox } from './Checkbox';
import { Field } from '../Field/Field';

describe('Checkbox', () => {
  it('toggles selected state on click', () => {
    const onChange = vi.fn();
    render(<Checkbox onChange={onChange}>Snap to grid</Checkbox>);
    const cb = screen.getByRole('checkbox') as HTMLInputElement;
    expect(cb.checked).toBe(false);
    fireEvent.click(cb);
    expect(onChange).toHaveBeenCalledWith(true, { alt: false });
  });

  it('says whether Alt was held as it changed', () => {
    const onChange = vi.fn();
    render(<Checkbox onChange={onChange}>x</Checkbox>);
    fireEvent.click(screen.getByRole('checkbox'), { altKey: true });
    expect(onChange).toHaveBeenCalledWith(true, { alt: true });
  });

  it('supports controlled value', () => {
    function Wrap() {
      const [v, setV] = useState(false);
      return <Checkbox isSelected={v} onChange={setV}>x</Checkbox>;
    }
    render(<Wrap />);
    const cb = screen.getByRole('checkbox') as HTMLInputElement;
    expect(cb.checked).toBe(false);
    fireEvent.click(cb);
    expect(cb.checked).toBe(true);
  });

  it('renders the label children', () => {
    render(<Checkbox>Visible</Checkbox>);
    expect(screen.getByText('Visible')).toBeTruthy();
  });

  it('marks the underlying input as disabled', () => {
    render(<Checkbox disabled>x</Checkbox>);
    expect((screen.getByRole('checkbox') as HTMLInputElement).disabled).toBe(true);
  });

  it('sets indeterminate on the underlying input', () => {
    render(<Checkbox indeterminate>x</Checkbox>);
    expect((screen.getByRole('checkbox') as HTMLInputElement).indeterminate).toBe(true);
  });

  it('keeps the mixed mark through a click that changes nothing', () => {
    render(<Checkbox indeterminate readOnly>x</Checkbox>);
    const cb = screen.getByRole('checkbox') as HTMLInputElement;
    fireEvent.click(cb);
    expect(cb.indeterminate).toBe(true);
    expect(cb.checked).toBe(false);
  });

  it('keeps the mixed mark while a controlled owner has not answered the click', () => {
    render(<Checkbox isSelected={false} indeterminate onChange={() => {}}>x</Checkbox>);
    const cb = screen.getByRole('checkbox') as HTMLInputElement;
    fireEvent.click(cb);
    expect(cb.indeterminate).toBe(true);
  });

  it('takes its name from a Field around it when its label renders nothing', () => {
    render(<Field label="Snap to grid"><Checkbox>{null}</Checkbox></Field>);
    expect(screen.getByRole('checkbox')).toHaveAccessibleName('Snap to grid');
  });
});
