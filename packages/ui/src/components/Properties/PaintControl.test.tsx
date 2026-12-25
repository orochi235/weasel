import { fireEvent, screen } from '@testing-library/react';
import type { Paint } from '@weasel-js/paint';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { PropertyControl } from './PropertyField';

const paint = { color: '#3a86ff' };

describe('an inline paint control', () => {
  it('keeps its editor mounted when disabled flips', () => {
    const at = (disabled: boolean) => (
      <PropertyControl kind="paint" control="inline" name="Fill" value={paint} disabled={disabled} onChange={() => {}} />
    );
    const { rerender } = renderWithIcons(at(false));
    const editor = screen.getByRole('radiogroup');
    rerender(at(true));
    expect(document.querySelector('[role=radiogroup]')).toBe(editor);
    rerender(at(false));
    expect(screen.getByRole('radiogroup')).toBe(editor);
  });

  it('describes a disabled inline control by its reason', () => {
    renderWithIcons(
      <PropertyControl kind="paint" control="inline" name="Fill" value={paint} disabled disabledReason="Locked by the theme" onChange={() => {}} />,
    );
    expect(screen.getByRole('group', { name: 'Fill' })).toHaveAccessibleDescription('Locked by the theme');
  });
});

const GRADIENT: Paint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0 },
  to: { x: 1, y: 0 },
  stops: [
    { offset: 0, color: '#ff0000ff' },
    { offset: 1, color: '#0000ffff' },
  ],
  units: 'bounds',
};

describe('a paint swatch control', () => {
  it('reports the cancel of an edit open when it becomes disabled', () => {
    const onInput = vi.fn();
    const onCancel = vi.fn();
    const onChange = vi.fn();
    const at = (disabled: boolean) => (
      <PropertyControl
        kind="paint" name="Fill" value={GRADIENT} disabled={disabled}
        onInput={onInput} onChange={onChange} onCancel={onCancel}
      />
    );
    const { rerender } = renderWithIcons(at(false));
    fireEvent.click(screen.getByRole('button', { name: /Fill/ }));
    fireEvent.input(screen.getByLabelText('Stop 1'), { target: { value: '#00ff00' } });
    expect(onInput).toHaveBeenCalled();
    rerender(at(true));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });
});
