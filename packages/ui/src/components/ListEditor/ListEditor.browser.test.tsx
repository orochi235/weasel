import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import { ListEditor } from '@weasel-js/ui/components/ListEditor';
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { renderWithIcons } from '../../testing/withIcons';

afterEach(cleanup);

test('typing goes on at the caret, in the same entry, when the owner reverses the list', async () => {
  const onChange = vi.fn();
  const list = (value: string[]) => <ListEditor aria-label="Glob" settleWhenIdle={false} value={value} onChange={onChange} />;
  const { rerender } = renderWithIcons(list(['abcd', 'other']));
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Glob 1' });
  field.focus();
  field.setSelectionRange(2, 2);
  await userEvent.keyboard('X');
  rerender(list(['other', 'abcd']));
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Glob 2' }));
  await userEvent.keyboard('Y');
  expect(document.activeElement).toHaveValue('abXYcd');
  expect(onChange).not.toHaveBeenCalled();
});
