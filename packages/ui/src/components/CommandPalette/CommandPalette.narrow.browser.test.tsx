import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { ActionsProvider, useAction } from '@weasel-js/routing/react';
import { renderWithIcons } from '../../testing/withIcons';
import { CommandPalette } from './CommandPalette';
import styles from './CommandPalette.module.css';

afterEach(cleanup);

const tag = 'internationalization';
const reason = 'customer_account_verification_configuration_is_required_for_this_command';
const shortcut = 'ShiftAltControlKeyboardShortcutWithAnUnbrokenName';
const chords = ['X', 'Y', 'Z'].map((key) => ({ kind: 'key' as const, key, mods: { mod: true, alt: true, shift: true } }));
const invoker = { timing: 'immediate' as const, run: () => {} };

function Commands() {
  useAction({ id: 'tag', label: 'Translate', tags: [tag], defaultBinding: chords, invoker });
  useAction({ id: 'reason', label: 'Verify', enabled: () => reason, invoker });
  useAction({ id: 'text', label: 'Rename', shortcut, invoker });
  useAction({ id: 'chips', label: 'Export', defaultBinding: chords, invoker });
  useAction({ id: 'combined', label: 'Publish', tags: [tag], enabled: () => reason, defaultBinding: chords, invoker });
  useAction({ id: 'all', label: 'Validate', tags: [tag], enabled: () => reason, shortcut, invoker });
  return null;
}

it('keeps command titles readable while each kind of secondary content wraps', async () => {
  await page.viewport(320, 640);
  renderWithIcons(
    <ActionsProvider>
      <Commands />
      <CommandPalette open onOpenChange={() => {}} />
    </ActionsProvider>,
  );
  const input = await screen.findByPlaceholderText('Search actions…');
  for (const query of ['Verify', 'Rename', 'Export', tag]) {
    fireEvent.change(input, { target: { value: query } });
    const rows = await screen.findAllByRole('option');
    expect(rows).toHaveLength(query === tag ? 3 : 1);
    for (const row of rows) {
      const label = row.querySelector<HTMLElement>(`.${styles.label}`)!;
      expect(label.clientWidth).toBeGreaterThanOrEqual(100);
      expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
    }
  }
});
