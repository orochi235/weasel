import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { useEffect } from 'react';
import { ActionsProvider, actionsNodeOf, useActionsRegistry } from './ActionsProvider';
import { DepRegistryProvider, useDepRegistry, type DepName, type DepRegistry } from './depRegistry';
import type { ActionsRegistry } from './registry';
import { InputScope } from './inputScope';

describe('activating an <InputScope>', () => {
  it('has moved the deps by the time the actions it shares announce the change', () => {
    const probe = 'probe' as DepName;
    const inner: Record<string, ActionsRegistry> = {};
    let outerActions: ActionsRegistry | null = null;
    let outerDeps: DepRegistry | null = null;
    function Outer() {
      outerActions = useActionsRegistry();
      outerDeps = useDepRegistry();
      return null;
    }
    function Canvas({ name }: { name: string }) {
      inner[name] = useActionsRegistry()!;
      const deps = useDepRegistry();
      useEffect(() => deps.register(probe, () => name as never), [deps, name]);
      return null;
    }
    render(
      <DepRegistryProvider>
        <ActionsProvider>
          <Outer />
          <InputScope><Canvas name="a" /></InputScope>
          <InputScope><Canvas name="b" /></InputScope>
        </ActionsProvider>
      </DepRegistryProvider>,
    );
    act(() => actionsNodeOf(inner.a!)!.activate({ keys: false }));
    const seen: unknown[] = [];
    const stop = outerActions!.subscribe(() => seen.push(outerDeps!.get(probe)));
    act(() => actionsNodeOf(inner.b!)!.activate({ keys: false }));
    stop();
    expect(seen).not.toHaveLength(0);
    expect(seen.every((v) => v === 'b')).toBe(true);
  });
});
