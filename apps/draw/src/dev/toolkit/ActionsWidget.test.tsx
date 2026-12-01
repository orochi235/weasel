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

function ProvideRuleCtx() {
  const reg = useDepRegistry();
  useEffect(() => reg.register('ruleCtx' as never, (() => () => ({})) as never), [reg]);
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

  it('shows an action eligibility disables as ineligible, and one its predicate disables as disabled', async () => {
    const gated = { id: 'gated', eligible: { when: () => false }, invoker: { timing: 'immediate', run: () => {} } } as unknown as Action;
    const off = { id: 'off', enabled: () => false, invoker: { timing: 'immediate', run: () => {} } } as unknown as Action;
    render(
      <DepRegistryProvider>
        <ProvideRuleCtx />
        <ActionsWidget actions={[gated, off]} />
      </DepRegistryProvider>,
    );
    expect(await screen.findByText('ineligible')).toBeTruthy();
    expect(screen.getByText('disabled')).toBeTruthy();
  });
});

const bound = (id: string, defaultBinding: unknown): Action => ({
  id, label: id, defaultBinding, invoker: { timing: 'immediate', run: () => {} },
}) as unknown as Action;
const bindingCell = (action: Action): string => {
  const { container, unmount } = render(<DepRegistryProvider><ActionsWidget actions={[action]} /></DepRegistryProvider>);
  const text = [...container.querySelectorAll('tr')].at(-1)?.textContent ?? '';
  unmount();
  return text;
};

describe('ActionsWidget binding column', () => {
  it('shows a dash for an action whose bindings resolve to none', () => {
    // Icon, Group, Binding and Enabled each show a dash.
    expect(bindingCell(bound('none', [])).split('—')).toHaveLength(5);
  });

  it('names the target of every spec kind that has one', () => {
    expect(bindingCell(bound('dbl', { kind: 'doubleClick', target: 'empty' }))).toContain('doubleClick(empty)');
    expect(bindingCell(bound('down', { kind: 'pointerDown', target: 'selected-body' }))).toContain('pointerDown(selected-body)');
  });

  it('names the key of a key binding that holds ctrl or meta', () => {
    expect(bindingCell(bound('k', { kind: 'key', key: 'k', mods: { ctrl: true } }))).toContain('key(k)');
    expect(bindingCell(bound('held', { kind: 'keyHeld', key: ' ', mods: { meta: true } }))).toContain('keyHeld(Space)');
  });

  it('shows an optional shift', () => {
    expect(bindingCell(bound('o', { kind: 'key', key: 'k', mods: { shift: 'optional' } }))).toContain('key(k)');
  });

  it('names a modifier the binding forbids', () => {
    expect(bindingCell(bound('plain', { kind: 'drag', mods: { shift: false } }))).toContain('without');
    expect(bindingCell(bound('any', { kind: 'drag' }))).not.toContain('without');
  });

  it('names a drag button other than the primary', () => {
    expect(bindingCell(bound('pan', { kind: 'drag', button: 'middle', target: 'empty' }))).toContain('drag:middle(empty)');
    expect(bindingCell(bound('move', { kind: 'drag', button: 'primary', target: 'empty' }))).toContain('drag(empty)');
  });
});
