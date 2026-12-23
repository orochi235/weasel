import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { DevtoolsActionEntry, DevtoolsActionVariant, DevtoolsRegistry } from '../protocol';
import { RegistryEntryDetail } from './RegistryEntryDetail';

afterEach(cleanup);

function show(variants: DevtoolsActionVariant[]): string[] {
  const action: DevtoolsActionEntry = {
    id: 'zoom', label: 'Zoom', icon: null, group: null, tags: [], shortcut: null, scope: 'ambient', invoker: 'immediate',
    requires: [], variants, enabled: true, active: null, hasPreview: false, eligible: null, bindings: [],
  };
  const registry: DevtoolsRegistry = { tools: [], actions: [action], deps: [], routingKinds: [] };
  render(<RegistryEntryDetail registry={registry} pick={{ category: 'actions', id: 'zoom' }} />);
  return variants.map(({ key }) => screen.getByText(key).closest('dt')!.nextElementSibling!.textContent!);
}

const variant = (key: string, state: Partial<DevtoolsActionVariant> = {}): DevtoolsActionVariant =>
  ({ key, label: key, icon: null, params: {}, ...state });

describe('an action’s variants', () => {
  it('each show their own state', () => {
    expect(show([variant('in', { enabled: 'at-limit', active: false }), variant('out', { enabled: true, active: true })]))
      .toEqual(['at-limit', 'enabled, active']);
  });

  it('show no state from a page that sends none', () => {
    expect(show([variant('in')])).toEqual(['–']);
  });
});
