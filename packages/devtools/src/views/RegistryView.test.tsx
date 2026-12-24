/** The Registry tab against a page the test plays, whose action statuses change with no notice. */
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import type { DevtoolsClient } from '../client';
import type { DevtoolsRegistry } from '../protocol';
import { RegistryView } from './RegistryView';

afterEach(cleanup);

const row = (name: string) => screen.getByRole('treeitem', { name: new RegExp(`^${name}\\b`) });

it("shows an action's new status with no notice, keeping the picked entry and the folded categories", async () => {
  let enabled: true | string = 'zoomed out';
  const client = {
    onChanged: () => () => {},
    request: async () => ({
      tools: [], deps: [{ name: 'view', depth: 0, stacked: 1 }], routingKinds: [],
      actions: [{
        id: 'zoomed.edit', label: 'Edit', icon: null, group: null, tags: [], shortcut: null, scope: 'ambient', invoker: 'immediate',
        requires: ['view'], variants: [], enabled, active: null, hasPreview: false, eligible: null, bindings: [],
      }],
    }) satisfies DevtoolsRegistry,
  } as unknown as DevtoolsClient;
  renderWithIcons(<RegistryView client={client} rootId="r" />);
  fireEvent.click((await waitFor(() => row('zoomed.edit'))).firstElementChild!);
  fireEvent.keyDown(row('Deps'), { key: 'ArrowLeft' });
  expect(row('zoomed.edit').textContent).toContain('disabled');
  enabled = true;
  await waitFor(() => expect(row('zoomed.edit').textContent).not.toContain('disabled'), { timeout: 2000 });
  expect(screen.getByRole('region', { name: 'Action zoomed.edit' })).toBeTruthy();
  expect(row('Deps')).toHaveAttribute('aria-expanded', 'false');
});
