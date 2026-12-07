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

  it('closes a menu opened before the list filled, adding nothing', () => {
    const onChange = vi.fn();
    const props = { 'aria-label': 'Marks', addLabel: 'Add mark', newEntry: kinds, maxItems: 2, onChange };
    const { rerender } = renderWithIcons(<ListEditor {...props} value={['a']} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add mark' }));
    rerender(<ListEditor {...props} value={['a', 'b']} />);
    expect(screen.queryByRole('menuitem', { name: 'Cue' })).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('writes nothing through a drawn entry while read-only or disabled', () => {
    for (const hold of [{ readOnly: true }, { disabled: true }]) {
      const onChange = vi.fn();
      const { unmount } = renderWithIcons(
        <ListEditor<number>
          {...hold}
          aria-label="Phase"
          value={[1]}
          onChange={onChange}
          newEntry={() => 0}
          renderEntry={(entry, set, name) => <button onClick={() => set(entry + 1)}>{name}</button>}
        />,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Phase 1' }));
      expect(onChange).not.toHaveBeenCalled();
      unmount();
    }
  });

  it('marks its entries as a list outright', () => {
    renderWithIcons(<ListEditor aria-label="Glob" value={['a']} onChange={() => {}} />);
    // A proxy: Safari drops the implicit role of a list drawn without markers, which jsdom never does.
    expect(screen.getByRole('list')).toHaveAttribute('role', 'list');
  });
});
