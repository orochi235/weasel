// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ActionsProvider, useActionsRegistry } from './ActionsProvider';
import { actionScopeOf } from './actionScope';
import { DepRegistryProvider, DepRegistryScope, useDepRegistry, type DepRegistry } from './depRegistry';
import type { ActionsRegistry } from './registry';

it('moves availability subscriptions when the provider switches dependency registries', () => {
  let registry: ActionsRegistry | null = null;
  let deps!: DepRegistry;
  function Probe() {
    registry = useActionsRegistry();
    deps = useDepRegistry();
    return null;
  }
  const tree = (isolate: boolean) => (
    <DepRegistryProvider>
      <DepRegistryScope isolate={isolate}>
        <ActionsProvider><Probe /></ActionsProvider>
      </DepRegistryScope>
    </DepRegistryProvider>
  );
  const view = render(tree(false));
  const outer = deps;
  const scope = actionScopeOf(registry)!;
  const listener = vi.fn();
  const off = scope.subscribe!(listener);
  view.rerender(tree(true));
  expect(listener).toHaveBeenCalledOnce();
  listener.mockClear();
  act(() => outer.changed?.());
  expect(listener).not.toHaveBeenCalled();
  act(() => deps.changed?.());
  expect(listener).toHaveBeenCalledOnce();
  off();
});
