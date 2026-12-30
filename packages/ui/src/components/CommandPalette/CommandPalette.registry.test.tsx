import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Action, ActionsRegistry } from '@weasel-js/routing';
import { renderWithIcons } from '../../testing/withIcons';
import { CommandPalette } from './CommandPalette';

const scope = vi.hoisted(() => ({ registry: null as unknown }));
vi.mock('@weasel-js/routing/react', async (actual) => ({
  ...(await actual<typeof import('@weasel-js/routing/react')>()),
  useActionsRegistry: () => scope.registry,
}));

afterEach(cleanup);
beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
});

const action = (label: string): Action =>
  ({ id: label.toLowerCase(), label, invoker: { timing: 'immediate', run: () => {} } }) as Action;

/** A registry standing in for a provider's, listing `labels` and recording what it triggers. */
function registryOf(labels: readonly string[]) {
  const trigger = vi.fn();
  const list = labels.map(action);
  return { list: () => list, trigger, subscribe: () => () => {} } as unknown as ActionsRegistry & { trigger: typeof trigger };
}

const selected = () => screen.getAllByRole('option').find((o) => o.getAttribute('aria-selected') === 'true');

describe('CommandPalette over a registry that changes', () => {
  it('keeps the highlight on the entry the user picked, not the index it sat at', () => {
    scope.registry = registryOf(['Alpha', 'Beta', 'Gamma', 'Delta']);
    const { rerender } = renderWithIcons(<CommandPalette open onOpenChange={() => {}} />);
    const input = screen.getByRole('combobox');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(selected()!.textContent).toBe('Gamma');
    scope.registry = registryOf(['Delta', 'Gamma', 'Beta', 'Alpha']);
    rerender(<CommandPalette open onOpenChange={() => {}} />);
    expect(selected()!.textContent).toBe('Gamma');
  });

  it('goes back to the first entry when the one picked is gone', () => {
    scope.registry = registryOf(['Alpha', 'Beta', 'Gamma']);
    const { rerender } = renderWithIcons(<CommandPalette open onOpenChange={() => {}} />);
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });
    scope.registry = registryOf(['Gamma', 'Alpha']);
    rerender(<CommandPalette open onOpenChange={() => {}} />);
    expect(selected()!.textContent).toBe('Gamma');
  });
});

describe('CommandPalette with nothing to list', () => {
  it.each([
    ['no registry', null, ''],
    ['no match', registryOf(['Alpha']), 'zzz'],
  ])('points aria-controls at no listbox with %s', (_why, registry, query) => {
    scope.registry = registry;
    renderWithIcons(<CommandPalette open onOpenChange={() => {}} />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: query } });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(input).not.toHaveAttribute('aria-controls');
  });
});

it('keeps the fallback after a previously picked command returns', async () => {
  scope.registry = registryOf(['Alpha', 'Beta']);
  const { rerender } = renderWithIcons(<CommandPalette open onOpenChange={() => {}} />);
  const input = screen.getByRole('combobox');
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  expect(selected()).toHaveTextContent('Beta');
  scope.registry = registryOf(['Alpha']);
  rerender(<CommandPalette open onOpenChange={() => {}} />);
  const restored = registryOf(['Alpha', 'Beta']);
  scope.registry = restored;
  rerender(<CommandPalette open onOpenChange={() => {}} />);
  fireEvent.keyDown(input, { key: 'Enter' });
  await act(async () => {});
  expect(restored.trigger).toHaveBeenCalledWith('alpha', undefined);
});

it.each(['Enter', 'click'])('runs a silently enabled command on %s', async (method) => {
  const registry = registryOf(['Alpha']);
  let enabled = false;
  Object.assign(registry.list()[0]!, { enabled: () => enabled });
  scope.registry = registry;
  renderWithIcons(<CommandPalette open onOpenChange={() => {}} />);
  const option = screen.getByRole('option');
  expect(option).toHaveAttribute('aria-disabled', 'true');
  enabled = true;
  if (method === 'Enter') fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
  else fireEvent.click(option);
  await act(async () => {});
  expect(registry.trigger).toHaveBeenCalledWith('alpha', undefined);
});
