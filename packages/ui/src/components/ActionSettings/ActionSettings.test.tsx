import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { ActionDisabledReason, type Action } from '@weasel-js/routing';
import { ActionsProvider } from '@weasel-js/routing/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { ActionBar } from '../ActionBar';
import { CommandPalette } from '../CommandPalette';
import { renderWithIcons } from '../../testing/withIcons';
import { RegisterAction } from '@weasel-js/routing/testing/registerAction';

afterEach(cleanup);
beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
});

const FORM: PrefGroup = {
  name: 'Snap Settings',
  children: { strict: { kind: 'boolean', name: 'Strict', description: '', default: false } },
};

function snapAction(run: (params?: Record<string, unknown>) => void, enabled = true): Action {
  return {
    id: 'snapSettings',
    label: 'Snap',
    group: 'g',
    enabled: () => (enabled ? true : ActionDisabledReason.NotApplicable),
    invoker: { timing: 'immediate', run: (_deps, params) => run(params) },
    settings: {
      schema: FORM,
      read: () => ({ values: { strict: true } }),
      params: (path, value) => ({ [path]: value, from: 'form' }),
    },
  };
}

describe('an action carrying settings, on a bar', () => {
  it('opens its form rather than running, and runs with each change', () => {
    const run = vi.fn();
    renderWithIcons(<ActionsProvider><RegisterAction action={snapAction(run)} /><ActionBar group="g" /></ActionsProvider>);
    const button = screen.getByRole('button', { name: 'Snap' });
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    fireEvent.click(button);
    expect(run).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Snap Settings' })).toBeInTheDocument();
    const strict = screen.getByRole('checkbox', { name: 'Strict' });
    expect(strict).toBeChecked();
    fireEvent.click(strict);
    expect(run).toHaveBeenCalledWith({ strict: false, from: 'form' });
  });

  it('opens nothing while the action cannot run', () => {
    renderWithIcons(<ActionsProvider><RegisterAction action={snapAction(vi.fn(), false)} /><ActionBar group="g" /></ActionsProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Snap' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

function PaletteHarness({ run }: { run: (params?: Record<string, unknown>) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <ActionsProvider>
      <RegisterAction action={snapAction(run)} />
      <button type="button" onClick={() => setOpen(true)}>open</button>
      <CommandPalette open={open} onOpenChange={setOpen} />
    </ActionsProvider>
  );
}

describe('an action carrying settings, in the palette', () => {
  it('opens its form in a dialog when chosen, rather than running bare', async () => {
    const run = vi.fn();
    renderWithIcons(<PaletteHarness run={run} />);
    // The palette reads the registry when it opens, so open it after the action registers.
    fireEvent.click(screen.getByText('open'));
    fireEvent.click(screen.getByRole('option', { name: /Snap/ }));
    await act(async () => {});
    expect(run).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Snap Settings' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Strict' }));
    expect(run).toHaveBeenCalledWith({ strict: false, from: 'form' });
  });
});

describe('a variant carrying settings with an unnamed form, in the palette', () => {
  it('titles its dialog as the row that opened it', async () => {
    const action: Action = {
      ...snapAction(vi.fn()),
      variants: [{ key: 'grid', label: 'Grid', params: { to: 'grid' } }],
      settings: { ...snapAction(vi.fn()).settings!, schema: { ...FORM, name: '' } },
    };
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <ActionsProvider>
          <RegisterAction action={action} />
          <button type="button" onClick={() => setOpen(true)}>open</button>
          <CommandPalette open={open} onOpenChange={setOpen} />
        </ActionsProvider>
      );
    }
    renderWithIcons(<Harness />);
    fireEvent.click(screen.getByText('open'));
    fireEvent.click(screen.getByRole('option', { name: 'Snap: Grid' }));
    await act(async () => {});
    expect(screen.getByRole('dialog', { name: 'Snap: Grid' })).toBeInTheDocument();
  });
});

/** A host that leaves the palette open when it asks to close, until its own close button. */
function LateHost({ asked }: { asked: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <ActionsProvider>
      <RegisterAction action={snapAction(vi.fn())} />
      <button type="button" onClick={() => setOpen(true)}>open</button>
      <button type="button" onClick={() => setOpen(false)}>close</button>
      <CommandPalette open={open} onOpenChange={asked} />
    </ActionsProvider>
  );
}

describe('an action carrying settings, under a host that closes the palette late', () => {
  it('opens its form only once the host has closed the palette', async () => {
    const asked = vi.fn();
    renderWithIcons(<LateHost asked={asked} />);
    fireEvent.click(screen.getByText('open'));
    fireEvent.click(screen.getByRole('option', { name: /Snap/ }));
    await act(async () => {});
    expect(asked).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('dialog', { name: 'Snap Settings' })).toBeNull();
    fireEvent.click(screen.getByText('close', { ignore: '[role="dialog"] *' }));
    expect(screen.getByRole('dialog', { name: 'Snap Settings' })).toBeInTheDocument();
  });
});
