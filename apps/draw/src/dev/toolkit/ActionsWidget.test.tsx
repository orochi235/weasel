import { render, screen } from '@testing-library/react';
import { DepRegistryProvider, useDepRegistry, type Action } from '@weasel-js/core';
import { useEffect } from 'react';
import { describe, expect, it } from 'vitest';
import { ActionsWidget } from './ActionsWidget';

const needsDep: Action = {
  id: 'probe.needsDep',
  requires: ['probeDep'],
  enabled: (deps?: Record<string, unknown>) => (deps?.probeDep === 1 ? true : 'dep-missing'),
  invoker: { timing: 'immediate', run: () => {} },
} as unknown as Action;

function ProvideDep() {
  const reg = useDepRegistry();
  useEffect(() => reg.register('probeDep' as never, (() => 1) as never), [reg]);
  return null;
}

describe('ActionsWidget', () => {
  it("asks an action's enabled predicate with the deps it requires", async () => {
    render(
      <DepRegistryProvider>
        <ProvideDep />
        <ActionsWidget actions={[needsDep]} />
      </DepRegistryProvider>,
    );
    expect(await screen.findByText('yes')).toBeTruthy();
    expect(screen.queryByText('dep-missing')).toBeNull();
  });
});
