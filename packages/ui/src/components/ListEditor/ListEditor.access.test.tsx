import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ListEditor } from './ListEditor';
import { renderWithIcons } from '../../testing/withIcons';

describe('ListEditor access', () => {
  const kinds = [{ label: 'Hit', make: () => 'hit' }, { label: 'Cue', make: () => 'cue' }];

  it('adds from a menu opened before the list changed to the list as it is when the kind is chosen', () => {
    const onChange = vi.fn();
    const props = { 'aria-label': 'Marks', addLabel: 'Add mark', newEntry: kinds, onChange };
    const { rerender } = renderWithIcons(<ListEditor {...props} value={['a']} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add mark' }));
    rerender(<ListEditor {...props} value={['a', 'b']} />);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cue' }));
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b', 'cue']);
  });

  it('declines an add from a menu opened before the list filled', () => {
    const onChange = vi.fn();
    const props = { 'aria-label': 'Marks', addLabel: 'Add mark', newEntry: kinds, maxItems: 2, onChange };
    const { rerender } = renderWithIcons(<ListEditor {...props} value={['a']} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add mark' }));
    rerender(<ListEditor {...props} value={['a', 'b']} />);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cue' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
