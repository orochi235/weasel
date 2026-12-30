import { act, render, renderHook, screen } from '@testing-library/react';
import { ActionDisabledReason, createDispatcher, type ActionsRegistry, type DepName } from '@weasel-js/routing';
import { useEffect, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import {
  ActionsProvider, DepRegistryProvider, InputScope, useAction, useActionsRegistry, useDepSource,
} from '@weasel-js/routing/react';
import { usePaletteItems } from './usePaletteItems';

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <ActionsProvider>
      <Group />
      {children}
    </ActionsProvider>
  );
}

function Group() {
  useAction({ id: 'group', label: 'Group', invoker: { timing: 'immediate' as const, run: () => {} } });
  return null;
}

describe('usePaletteItems', () => {
  it('keeps the list it last showed once closed, for the dialog fading out', () => {
    const { result, rerender } = renderHook(({ open }) => usePaletteItems(open, ''), {
      wrapper: Wrapper,
      initialProps: { open: false },
    });
    rerender({ open: true });
    expect(result.current.filtered.map((i) => i.label)).toEqual(['Group']);
    rerender({ open: false });
    expect(result.current.filtered.map((i) => i.label)).toEqual(['Group']);
  });
});

function Placed() {
  useAction({
    id: 'dropPin',
    label: 'Drop pin',
    variants: [{ key: 'here', label: 'Here', params: { world: { x: 1, y: 2 } } }],
    enabled: (_deps, at) => (at?.x === 1 && at.y === 2) || ActionDisabledReason.NotApplicable,
    invoker: { timing: 'immediate' as const, run: () => {} },
  });
  return null;
}

describe('usePaletteItems enabled state', () => {
  it('asks a variant whose params carry a world point at that point, as trigger does', () => {
    const { result, rerender } = renderHook(({ open }) => usePaletteItems(open, 'pin'), {
      wrapper: ({ children }: { children: ReactNode }) => <ActionsProvider><Placed />{children}</ActionsProvider>,
      initialProps: { open: false },
    });
    rerender({ open: true });
    expect(result.current.filtered.map((item) => result.current.enabledOf(item).enabled)).toEqual([true]);
  });
});

function Labels({ open }: { open: boolean }) {
  return <span data-testid="labels">{usePaletteItems(open, '').filtered.map((i) => i.label).join()}</span>;
}

describe('usePaletteItems while open', () => {
  it('lists the actions the same mount registers, before or after it', () => {
    render(<ActionsProvider><Labels open /><Group /></ActionsProvider>);
    expect(screen.getByTestId('labels').textContent).toBe('Group');
  });

  it('drops an action unregistered while it is open', () => {
    const view = (group: boolean) => <ActionsProvider>{group && <Group />}<Labels open /></ActionsProvider>;
    const { rerender } = render(view(true));
    expect(screen.getByTestId('labels').textContent).toBe('Group');
    rerender(view(false));
    expect(screen.getByTestId('labels').textContent).toBe('');
  });
});

/** A canvas's scope: a selection-gated action and the dep that opens it, which the root's dep registry cannot see. */
function GatedScope({ active }: { active: boolean }) {
  useDepSource('gate' as DepName, () => true as never);
  useAction({
    id: 'gated',
    label: 'Gated',
    requires: ['gate' as DepName],
    enabled: (deps) => ((deps as Record<string, unknown>).gate === true) || ActionDisabledReason.NotApplicable,
    invoker: { timing: 'immediate' as const, run: () => {} },
  });
  const registry = useActionsRegistry();
  useEffect(() => { if (active) registry?.activate(); }, [active, registry]);
  return null;
}

function Enabled() {
  const items = usePaletteItems(true, 'gated');
  return <span data-testid="enabled">{items.filtered.map((i) => String(items.enabledOf(i).enabled)).join()}</span>;
}

describe('usePaletteItems in an active scope below it', () => {
  it("asks an action with that scope's deps, as trigger runs it", () => {
    render(
      <DepRegistryProvider>
        <ActionsProvider>
          <InputScope><GatedScope active /></InputScope>
          <Enabled />
        </ActionsProvider>
      </DepRegistryProvider>,
    );
    act(() => {});
    expect(screen.getByTestId('enabled').textContent).toBe('true');
  });
});

/** A plain action whose id is another action's variant key, each answering `enabled` its own way. */
function SharedKey() {
  useAction({
    id: 'align',
    label: 'Align',
    variants: [{ key: 'left', label: 'Left', params: { side: 'left' } }],
    enabled: () => ActionDisabledReason.SelectionRequired,
    invoker: { timing: 'immediate' as const, run: () => {} },
  });
  useAction({ id: 'align:left', label: 'Flush left', invoker: { timing: 'immediate' as const, run: () => {} } });
  return null;
}

describe('usePaletteItems with a plain id equal to a variant key', () => {
  it("keeps each entry's own enabled state", () => {
    const { result } = renderHook(() => usePaletteItems(true, ''), {
      wrapper: ({ children }: { children: ReactNode }) => <ActionsProvider><SharedKey />{children}</ActionsProvider>,
    });
    act(() => {});
    const states = result.current.filtered.map((i) => [i.label, result.current.enabledOf(i).enabled]);
    expect(states).toEqual([['Left', false], ['Flush left', true]]);
  });
});

it('follows a dispatcher arriving and leaving for an ongoing settings command', () => {
  let registry: ActionsRegistry | null = null;
  function Ongoing() {
    registry = useActionsRegistry();
    useAction({
      id: 'edit-settings',
      label: 'Edit settings',
      settings: { schema: { name: 'Edit settings', children: {} }, read: () => ({ values: {} }) },
      invoker: { timing: 'ongoing', start: () => ({}) },
    });
    return null;
  }
  const { result } = renderHook(() => usePaletteItems(true, ''), {
    wrapper: ({ children }: { children: ReactNode }) => <ActionsProvider><Ongoing />{children}</ActionsProvider>,
  });
  const enabled = () => result.current.enabledOf(result.current.filtered[0]!).enabled;
  expect(enabled()).toBe(false);
  let release: (() => void) | undefined;
  act(() => { release = registry!.setDispatcher(createDispatcher()); });
  expect(enabled()).toBe(true);
  act(() => release?.());
  expect(enabled()).toBe(false);
});
