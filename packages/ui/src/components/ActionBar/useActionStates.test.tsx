import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DepRegistryProvider, useDepSource } from '@weasel-js/routing/react';
import type { Action, ActionItem, DepName } from '@weasel-js/routing';
import { ActionDisabledReason } from '@weasel-js/routing';
import { useActionStates } from './useActionStates';

const action: Action = {
  id: 'gated',
  label: 'Gated',
  requires: ['gate' as DepName],
  invoker: { timing: 'immediate', run: () => {} },
  enabled: (deps) => (deps as Record<string, unknown> | undefined)?.gate as 'selection-required' | 'locked',
};

const item: ActionItem = { key: 'gated', action, label: 'Gated', tags: [] };

function Gate({ reason }: { reason: string }) {
  useDepSource('gate' as DepName, () => reason as never);
  return null;
}

function Reason() {
  const [state] = useActionStates([item]);
  return <span data-testid="reason">{state!.disabledReason}</span>;
}

it('catches up when a dep the same commit publishes changes only the reason', () => {
  const view = (reason: string) => (
    <DepRegistryProvider>
      <Reason />
      <Gate reason={reason} />
    </DepRegistryProvider>
  );
  const { rerender } = render(view('selection-required'));
  expect(screen.getByTestId('reason').textContent).toBe('selection-required');
  rerender(view('locked'));
  expect(screen.getByTestId('reason').textContent).toBe('locked');
});

const placed: Action = {
  id: 'dropPin',
  label: 'Drop pin',
  enabled: (_deps, at) => (at?.x === 1 && at.y === 2) || ActionDisabledReason.NotApplicable,
  invoker: { timing: 'immediate', run: () => {} },
};

function PlacedState() {
  const [state] = useActionStates([{ key: 'here', action: placed, label: 'Here', tags: [], params: { world: { x: 1, y: 2 } } }]);
  return <span data-testid="state">{String(state?.disabled)}</span>;
}

it('asks an item whose params carry a world point at that point', () => {
  render(<PlacedState />);
  expect(screen.getByTestId('state').textContent).toBe('false');
});

const standalone: Action = {
  id: 'standalone',
  label: 'Standalone',
  enabled: (deps) => deps !== undefined || ActionDisabledReason.NotApplicable,
  invoker: { timing: 'immediate', run: () => {} },
};

function StandaloneState() {
  const [state] = useActionStates([{ key: 'standalone', action: standalone, label: 'Standalone', tags: [] }]);
  return <span data-testid="state">{String(state?.disabled)}</span>;
}

it('asks an action with no dep registry in scope with the empty deps trigger runs it with', () => {
  render(<StandaloneState />);
  expect(screen.getByTestId('state').textContent).toBe('false');
});
