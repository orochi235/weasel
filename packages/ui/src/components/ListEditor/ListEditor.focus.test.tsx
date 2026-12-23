import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { ListEditor } from './ListEditor';
import { renderWithIcons } from '../../testing/withIcons';

const press = (name: string): void => {
  const button = screen.getByRole('button', { name });
  button.focus();
  fireEvent.click(button);
};

function Globs({ initial, ...rest }: { initial: string[]; maxItems?: number; reorder?: boolean; entryDisabled?: (i: number) => boolean }) {
  const [value, setValue] = useState(initial);
  return <ListEditor aria-label="Glob" value={value} onChange={setValue} {...rest} />;
}

describe('ListEditor focus', () => {
  it('focuses an added entry once a deferred update brings it in', () => {
    const props = { 'aria-label': 'Glob', onChange: () => {} };
    const { rerender } = renderWithIcons(<ListEditor {...props} value={['a']} />);
    press('Add');
    rerender(<ListEditor {...props} value={['a', '']} />);
    expect(screen.getByRole('textbox', { name: 'Glob 2' })).toHaveFocus();
  });

  it('leaves focus where it was moved before a deferred update arrives', () => {
    const props = { 'aria-label': 'Glob', onChange: () => {} };
    const { rerender } = renderWithIcons(<ListEditor {...props} value={['a']} />);
    press('Add');
    const first = screen.getByRole('textbox', { name: 'Glob 1' });
    first.focus();
    rerender(<ListEditor {...props} value={['a', '']} />);
    expect(first).toHaveFocus();
  });

  it('moves no focus on an unrelated update after the owner declines an add', () => {
    const props = { 'aria-label': 'Glob', onChange: () => {} };
    const { rerender } = renderWithIcons(<ListEditor {...props} value={['a']} />);
    press('Add');
    rerender(<ListEditor {...props} value={['a']} />);
    rerender(<ListEditor {...props} value={['a', 'b']} />);
    expect(screen.getByRole('button', { name: 'Add' })).toHaveFocus();
  });

  it('focuses an added entry its owner brings in after redrawing the list as it was', () => {
    const props = { 'aria-label': 'Glob', onChange: () => {} };
    const { rerender } = renderWithIcons(<ListEditor {...props} value={['a']} />);
    press('Add');
    rerender(<ListEditor {...props} value={['a']} />);
    rerender(<ListEditor {...props} value={['a', '']} />);
    expect(screen.getByRole('textbox', { name: 'Glob 2' })).toHaveFocus();
  });

  it('leaves focus outside the list when a removal lands after it moved there', () => {
    const list = (value: string[]) => (
      <>
        <ListEditor aria-label="Glob" onChange={() => {}} value={value} />
        <button type="button">Elsewhere</button>
      </>
    );
    const { rerender } = renderWithIcons(list(['a', 'b']));
    press('Remove Glob 2');
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });
    elsewhere.focus();
    rerender(list(['a']));
    expect(elsewhere).toHaveFocus();
  });

  it('passes over a disabled field when the entry after it is removed', () => {
    renderWithIcons(<Globs initial={['a', 'b']} entryDisabled={(i) => i === 0} />);
    press('Remove Glob 2');
    expect(screen.getByRole('button', { name: 'Remove Glob 1' })).toHaveFocus();
  });

  it('moves focus to the handle of an entry moved to where its field is disabled', () => {
    renderWithIcons(<Globs initial={['a', 'b']} reorder entryDisabled={(i) => i === 1} />);
    const field = screen.getByRole('textbox', { name: 'Glob 1' });
    field.focus();
    fireEvent.keyDown(field, { key: 'ArrowDown', altKey: true });
    expect(screen.getByRole('button', { name: 'Drag to reorder Glob 2' })).toHaveFocus();
  });

  it('passes over a disabled field when adding fills the list', () => {
    renderWithIcons(<Globs initial={['a']} maxItems={2} entryDisabled={(i) => i === 1} />);
    press('Add');
    expect(screen.getByRole('button', { name: 'Remove Glob 2' })).toHaveFocus();
  });

  it('moves focus to the handle of the entry left when nothing else beside it can take it', () => {
    function Locked() {
      const [value, setValue] = useState([1, 2]);
      return (
        <ListEditor<number>
          aria-label="Phase"
          reorder
          value={value}
          onChange={setValue}
          minItems={1}
          maxItems={2}
          newEntry={[]}
          renderEntry={(entry, _set, name) => <output aria-label={name}>{entry}</output>}
        />
      );
    }
    renderWithIcons(<Locked />);
    press('Remove Phase 2');
    expect(screen.getByRole('button', { name: 'Drag to reorder Phase 1' })).toHaveFocus();
  });
});
