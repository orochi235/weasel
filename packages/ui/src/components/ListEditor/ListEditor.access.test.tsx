import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

  describe('Enter in a list of several kinds', () => {
    const onChange = vi.fn();
    function Marks({ maxItems }: { maxItems?: number }) {
      const [value, setValue] = useState(['a', 'b']);
      return <ListEditor aria-label="Mark" newEntry={kinds} maxItems={maxItems} value={value} onChange={(next) => { setValue(next); onChange(next); }} />;
    }
    const enter = () => {
      const field = screen.getByRole('textbox', { name: 'Mark 1' });
      field.focus();
      fireEvent.change(field, { target: { value: 'ax' } });
      fireEvent.keyDown(field, { key: 'Enter' });
      return field;
    };
    beforeEach(() => onChange.mockReset());

    it('commits the text and adds the kind chosen after the entry', () => {
      renderWithIcons(<Marks />);
      enter();
      expect(onChange.mock.calls).toEqual([[['ax', 'b']]]);
      fireEvent.click(screen.getByRole('menuitem', { name: 'Cue' }));
      expect(onChange).toHaveBeenLastCalledWith(['ax', 'cue', 'b']);
      expect(screen.getByRole('textbox', { name: 'Mark 2' })).toHaveFocus();
    });

    it('adds nothing and returns focus to the entry when the menu is dismissed, its button then adding at the end', () => {
      renderWithIcons(<Marks />);
      const field = enter();
      fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
      expect(screen.queryByRole('menuitem')).toBeNull();
      expect(field).toHaveFocus();
      fireEvent.click(screen.getByRole('button', { name: 'Add' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'Hit' }));
      expect(onChange).toHaveBeenLastCalledWith(['ax', 'b', 'hit']);
    });

    it('only commits the text when the list is full', () => {
      renderWithIcons(<Marks maxItems={2} />);
      enter();
      expect(onChange.mock.calls).toEqual([[['ax', 'b']]]);
      expect(screen.queryByRole('menuitem')).toBeNull();
    });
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
