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

function Globs({ initial, ...rest }: { initial: string[]; maxItems?: number; entryDisabled?: (i: number) => boolean }) {
  const [value, setValue] = useState(initial);
  return <ListEditor aria-label="Glob" value={value} onChange={setValue} {...rest} />;
}

describe('ListEditor focus', () => {
  it('passes over a disabled field when the entry after it is removed', () => {
    renderWithIcons(<Globs initial={['a', 'b']} entryDisabled={(i) => i === 0} />);
    press('Remove Glob 2');
    expect(screen.getByRole('button', { name: 'Remove Glob 1' })).toHaveFocus();
  });

  it('passes over a disabled field when adding fills the list', () => {
    renderWithIcons(<Globs initial={['a']} maxItems={2} entryDisabled={(i) => i === 1} />);
    press('Add');
    expect(screen.getByRole('button', { name: 'Remove Glob 2' })).toHaveFocus();
  });
});
