import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { DialogRow } from '@weasel-js/ui/components/Properties';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(cleanup);

test('a press outside the dialog cancels through onCancel', async () => {
  const onDone = vi.fn();
  const onCancel = vi.fn();
  renderWithIcons(<DialogRow label="Globs" summary="a" onDone={onDone} onCancel={onCancel}>{() => <p>body</p>}</DialogRow>);
  await userEvent.click(screen.getByRole('button', { name: 'Edit Globs' }));
  await userEvent.click(document.querySelector('[data-weasel-overlay]')!);
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onDone).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a press outside closes a live dialog as done', async () => {
  const onDone = vi.fn();
  renderWithIcons(<DialogRow label="Globs" summary="a" onDone={onDone}>{() => <p>body</p>}</DialogRow>);
  await userEvent.click(screen.getByRole('button', { name: 'Edit Globs' }));
  await userEvent.click(document.querySelector('[data-weasel-overlay]')!);
  expect(onDone).toHaveBeenCalledTimes(1);
});
