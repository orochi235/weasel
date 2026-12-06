import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { key } from '@weasel-js/gestures';
import { ActionsProvider, useCommand } from '@weasel-js/routing/react';
import { ShortcutSheet } from '@weasel-js/ui/components/ShortcutSheet';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// Whether a row's keys fit beside its name is layout, which jsdom does not do.

afterEach(cleanup);

const noop = () => {};

function Commands() {
  useCommand('doc.export', 'Export the document', noop, {
    group: 'file', keys: ['Mod+Shift+Alt+E', 'Mod+Shift+Alt+X', 'Mod+Shift+Alt+P', 'Mod+Shift+Alt+D'].map((k) => key(k)),
  });
  return null;
}

it('wraps a row of keys too wide for a narrow sheet, clipping none and leaving its name room', async () => {
  await page.viewport(320, 640);
  renderWithIcons(<ActionsProvider><Commands /><ShortcutSheet open onOpenChange={noop} apple={false} /></ActionsProvider>);
  const list = await screen.findByRole('region', { name: 'Shortcuts' });
  const room = list.getBoundingClientRect();
  const caps = [...list.querySelectorAll('kbd')];
  expect(caps.length).toBeGreaterThan(8);
  for (const cap of caps) {
    const r = cap.getBoundingClientRect();
    expect(r.left).toBeGreaterThanOrEqual(room.left);
    expect(r.right).toBeLessThanOrEqual(room.right);
  }
  expect(screen.getByText('Export the document').getBoundingClientRect().width).toBeGreaterThan(100);
});
