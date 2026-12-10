import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it, vi } from 'vitest';
import { requireAt } from '../testing/require';
import { DraftDialogRow } from './DraftDialogRow';

/** A row whose body hands out its setter, as one that writes after an async step would keep it. */
function row(props: {
  disabled?: boolean;
  value?: unknown;
  setValue: (v: unknown) => void;
  kept: ((v: unknown) => void)[];
  updates?: ((fn: (v: unknown) => unknown) => void)[];
}) {
  return (
    <DraftDialogRow
      label="Name"
      summary="name"
      value={props.value ?? 'old'}
      setValue={props.setValue}
      disabled={props.disabled}
    >
      {(value, set, update) => {
        props.kept.push(set);
        props.updates?.push(update);
        return <span>draft: {String(value)}</span>;
      }}
    </DraftDialogRow>
  );
}

describe('<DraftDialogRow>', () => {
  it("drops a write from a canceled opening's body rather than seeding the next opening's draft", () => {
    const kept: ((v: unknown) => void)[] = [];
    const setValue = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderWithIcons(row({ setValue, kept }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    const stale = requireAt(kept, -1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    act(() => stale('from the first opening'));
    expect(screen.getByText('draft: old')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(setValue).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('writes nothing at Done once the row is disabled, and takes no edit while it is', () => {
    const kept: ((v: unknown) => void)[] = [];
    const setValue = vi.fn();
    const view = renderWithIcons(row({ setValue, kept }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    act(() => requireAt(kept, -1)('new'));
    view.rerender(row({ setValue, kept, disabled: true }));
    act(() => requireAt(kept, -1)('newer'));
    expect(screen.getByText('draft: new')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(setValue).not.toHaveBeenCalled();
  });

  it('takes no write from a body that kept its setter from before the row was disabled', () => {
    const kept: ((v: unknown) => void)[] = [];
    const setValue = vi.fn();
    const view = renderWithIcons(row({ setValue, kept }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    const early = requireAt(kept, -1);
    view.rerender(row({ setValue, kept, disabled: true }));
    act(() => early('imported'));
    view.rerender(row({ setValue, kept }));
    expect(screen.getByText('draft: old')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(setValue).not.toHaveBeenCalled();
  });

  it('folds a late update into the value the row holds now, not the one it opened with', () => {
    const kept: ((v: unknown) => void)[] = [];
    const updates: ((fn: (v: unknown) => unknown) => void)[] = [];
    const setValue = vi.fn();
    const at = (value: unknown) => row({ setValue, kept, updates, value });
    const view = renderWithIcons(at({ a: 1, b: 1 }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    const pending = requireAt(updates, -1);
    view.rerender(at({ a: 1, b: 2 }));
    act(() => pending((v) => ({ ...(v as object), a: 5 })));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(setValue).toHaveBeenCalledWith({ a: 5, b: 2 });
  });
});
