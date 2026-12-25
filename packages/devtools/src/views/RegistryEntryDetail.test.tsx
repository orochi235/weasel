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

  it('show the label and params each was asked with, beside its state', () => {
    const [h, v] = show([
      variant('h', { label: 'Horizontal', params: { axis: 'x' }, enabled: true, active: false }),
      variant('v', { label: 'Vertical', params: { axis: 'y' }, enabled: 'locked', active: false }),
    ]);
    expect(h).toContain('enabled');
    expect(h).toContain('Horizontal');
    expect(screen.getByRole('group', { name: 'h params' }).textContent).toContain('x');
    expect(v).toContain('locked');
    expect(v).toContain('Vertical');
    expect(screen.getByRole('group', { name: 'v params' }).textContent).toContain('y');
  });

  it('leave out a label that repeats the key and params that are empty', () => {
    expect(show([variant('in', { enabled: true, active: false })])).toEqual(['enabled']);
    expect(screen.queryByRole('group', { name: 'in params' })).toBeNull();
  });
});
