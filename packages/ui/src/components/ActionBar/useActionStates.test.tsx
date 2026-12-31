import { expect, it } from 'vitest';
import { memo } from 'react';
import { act, render, screen } from '@testing-library/react';
import { ActionsProvider, DepRegistryProvider, useActionsRegistry, useDepSource } from '@weasel-js/routing/react';
import type { Action, ActionItem, ActionsRegistry, DepName } from '@weasel-js/routing';
import { actionItems, ActionDisabledReason, dynamicActionId } from '@weasel-js/routing';
import { getOwn } from '@weasel-js/registry';
import { usePaletteItems } from '../CommandPalette/usePaletteItems';
import { useRegisteredActions } from '../Prefs/leafKinds/registeredActions';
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

const reasonOf = (id: string, dep: string): Action => ({
  id,
  label: id,
  requires: [dep as DepName],
  invoker: { timing: 'immediate', run: () => {} },
  enabled: (deps) => getOwn(deps as Record<string, unknown>, dep) as 'locked',
});

const pair: ActionItem[] = [
  { key: 'a', action: reasonOf('a', 'gateA'), label: 'A', tags: [] },
  { key: 'b', action: reasonOf('b', 'gateB'), label: 'B', tags: [] },
];

const Reasons = memo(function Reasons() {
  const states = useActionStates(pair);
  return <span data-testid="reasons">{states.map((s) => s.disabledReason).join('|')}</span>;
});

function Gates({ a, b }: { a: string; b: string }) {
  useDepSource('gateA' as DepName, () => a as never);
  useDepSource('gateB' as DepName, () => b as never);
  return null;
}

it('shows each new reason when the joined reasons read the same before and after', () => {
  const view = (a: string, b: string) => (
    <DepRegistryProvider>
      <Reasons />
      <Gates key={a} a={a} b={b} />
    </DepRegistryProvider>
  );
  const { rerender } = render(view('locked,true/undefined/remote', 'offline'));
  rerender(view('locked', 'remote,true/undefined/offline'));
  expect(screen.getByTestId('reasons').textContent).toBe('locked|remote,true/undefined/offline');
});

it("agrees with trigger, as the palette does, on the point and view an action's tuning supplies", () => {
  const viewed = { viewId: 'minimap' } as never;
  let reg!: ActionsRegistry;
  let asked!: () => { button: boolean; palette: boolean; trigger: boolean };
  function Chrome() {
    reg = useActionsRegistry()!;
    useDepSource('ruleCtx', () => () => ({ viewId: null }) as never);
    const items = useRegisteredActions().flatMap(actionItems);
    const states = useActionStates(items);
    const palette = usePaletteItems(true, '');
    asked = () => ({
      button: !states[0]!.disabled,
      palette: palette.enabledOf(items[0]!).enabled,
      trigger: reg.trigger(dynamicActionId('dropPin')),
    });
    return null;
  }
  render(<DepRegistryProvider><ActionsProvider><Chrome /></ActionsProvider></DepRegistryProvider>);
  const all = (on: boolean) => ({ button: on, palette: on, trigger: on });
  act(() => { reg.register({ ...placed, eligible: { when: (ctx) => ctx.viewId === 'minimap' } }); });
  act(() => { reg.tune('dropPin', { params: { world: { x: 1, y: 2 } } }); });
  expect(asked()).toEqual(all(false));
  act(() => { reg.tune('dropPin', { params: viewed }); });
  expect(asked()).toEqual(all(true));
});

it('says an action is ineligible when its eligibility refuses, and not when its predicate does', () => {
  const states: { disabled: boolean; ineligible?: true }[] = [];
  const gated: Action = { id: 'elig', label: 'Elig', eligible: { when: () => false }, invoker: { timing: 'immediate', run: () => {} } } as Action;
  const off: Action = { id: 'off', label: 'Off', enabled: () => ActionDisabledReason.NotApplicable, invoker: { timing: 'immediate', run: () => {} } };
  function Probe() {
    useDepSource('ruleCtx', () => () => ({ viewId: null }) as never);
    states.splice(0, states.length, ...useActionStates([
      { key: 'elig', action: gated, label: 'Elig', tags: [] },
      { key: 'off', action: off, label: 'Off', tags: [] },
    ]));
    return null;
  }
  render(<DepRegistryProvider><Probe /></DepRegistryProvider>);
  expect(states[0]).toMatchObject({ disabled: true, ineligible: true });
  expect(states[1]!.disabled).toBe(true);
  expect(states[1]!.ineligible).toBeUndefined();
});
