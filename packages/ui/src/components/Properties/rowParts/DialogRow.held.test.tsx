import { act, fireEvent, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIcons } from '../../../testing/withIcons';
import userEvent from '@testing-library/user-event';
import { TextArea } from '../../TextArea';
import { Disabled, ReadOnly } from '../../Disabled';
import { DialogRow } from './DialogRow';

/** A row with a native editor and a body that keeps its `close`, opened, and a way to hold it. */
function setup({ cancelable = true, outer = false }: { cancelable?: boolean; outer?: boolean } = {}) {
  const onDone = vi.fn();
  const onCancel = vi.fn();
  let kept: () => void = () => {};
  const at = (held: boolean) => {
    const row = (
      <DialogRow
        label="Globs"
        summary="a"
        disabled={outer ? undefined : held}
        onDone={onDone}
        onCancel={cancelable ? onCancel : undefined}
      >
        {(close) => {
          kept = close;
          return <textarea aria-label="glob" defaultValue="a" />;
        }}
      </DialogRow>
    );
    const wrapped: ReactNode = outer ? <Disabled when={held}>{row}</Disabled> : row;
    return wrapped;
  };
  const view = renderWithIcons(at(false));
  fireEvent.click(screen.getByRole('button', { name: 'Edit Globs' }));
  const hold = () => view.rerender(at(true));
  return { onDone, onCancel, hold, close: () => act(() => kept()) };
}

describe('DialogRow held while its dialog is open', () => {
  it('keeps the dialog open with its native editor inert', () => {
    const { hold } = setup();
    const glob = screen.getByRole('textbox', { name: 'glob' });
    expect(glob.closest('[inert]')).toBeNull();
    hold();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(glob.closest('[inert]')).not.toBeNull();
    expect(screen.getByRole('textbox', { name: 'glob' })).toBe(glob);
  });

  it('disables Done and keeps Cancel and the close button live', () => {
    const { hold, onCancel, onDone } = setup();
    hold();
    expect(screen.getByRole('button', { name: 'Done' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Close dialog' })).not.toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it("closes through onCancel, not onDone, when the body calls its close", () => {
    const { hold, close, onCancel, onDone } = setup();
    hold();
    close();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes on Escape without onDone when the row has no onCancel', () => {
    const { hold, onDone } = setup({ cancelable: false });
    hold();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is held by a Disabled scope around the row as by its own prop', () => {
    const { hold, close, onDone, onCancel } = setup({ outer: true });
    hold();
    expect(screen.getByRole('textbox', { name: 'glob' }).closest('[inert]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Done' })).toBeDisabled();
    close();
    expect(onDone).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('moves focus from the body to the dialog as the body goes inert', () => {
    const { hold } = setup();
    screen.getByRole('textbox', { name: 'glob' }).focus();
    hold();
    expect(screen.getByRole('dialog')).toHaveFocus();
  });
});


it('makes native footer actions inert and moves their focus to the dialog', () => {
  const view = (disabled: boolean) => (
    <DialogRow label="Globs" summary="a" disabled={disabled} footer={<button type="button">Save</button>}>
      <input />
    </DialogRow>
  );
  const { rerender } = renderWithIcons(view(false));
  fireEvent.click(screen.getByRole('button', { name: 'Edit Globs' }));
  const save = screen.getByRole('button', { name: 'Save' });
  act(() => save.focus());
  expect(save.closest('[inert]')).toBeNull();
  rerender(view(true));
  expect(save.closest('[inert]')).not.toBeNull();
  expect(screen.getByRole('dialog')).toHaveFocus();
});


it('keeps a kit editor focusable and read-only under a read-only scope', async () => {
  const user = userEvent.setup();
  const edit = vi.fn();
  renderWithIcons(
    <ReadOnly>
      <DialogRow label="Globs" summary="a">
        <TextArea aria-label="Globs" defaultValue="a" onChange={edit} />
      </DialogRow>
    </ReadOnly>,
  );
  await user.click(screen.getByRole('button', { name: 'Edit Globs' }));
  const editor = screen.getByRole('textbox', { name: 'Globs' });
  await user.type(editor, 'b');
  expect(editor).toHaveFocus();
  expect(editor).toHaveValue('a');
  expect(edit).not.toHaveBeenCalled();
});
