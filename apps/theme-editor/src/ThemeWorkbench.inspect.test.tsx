import './labTestSetup';
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ThemeDefinition } from '@weasel-js/theme';
import type { StoredTheme } from '@weasel-js/theme/engine';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeWorkbench } from './ThemeWorkbench';

// jsdom resolves no stylesheet cascade, so the element reads what the test says it reads.
const read = vi.hoisted(() => ({ tokens: [] as string[] }));
vi.mock('./theme/inspect', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./theme/inspect')>()),
  tokensReadAt: (_target: Element, _root: Element, _sheets: unknown, defined: (t: string) => boolean = () => true) => read.tokens.filter(defined),
}));

// Dark is the default; `light-only` is a pin with only a light branch, so it is a token in the light pane alone.
const def = {
  name: 'x',
  axes: { mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } } },
  pins: {
    both: { value: '3px', type: 'dimension' },
    'light-only': { by: 'mode', light: { value: '4px', type: 'dimension' } },
  },
} as unknown as ThemeDefinition;
const stored: StoredTheme = { name: 'x', hash: 'x1', emits: true, definition: def };

describe('<ThemeWorkbench> Inspect', () => {
  afterEach(cleanup);

  it('reads the tokens of the pane clicked, not the default mode', async () => {
    renderWithIcons(
      <ThemeWorkbench
        api={{ list: async () => [stored], get: async () => stored, put: vi.fn() }}
        themes={[stored]}
        stored={stored}
        start={{ definition: def, baseHash: 'x1' }}
        onPick={vi.fn()}
        onSaved={vi.fn()}
        onReload={vi.fn(async () => {})}
        onDiscard={vi.fn(async () => {})}
        onNew={vi.fn(() => null)}
      />,
    );
    read.tokens = ['light-only', 'both', 'nowhere'];
    await userEvent.click(screen.getByRole('button', { name: 'Inspect' }));
    const light = document.querySelector<HTMLElement>('[data-wzl-theme="draft-x"][data-wzl-mode="light"]')!;
    await userEvent.click(within(light).getAllByRole('button', { name: 'Primary' })[0]!);
    const list = within(screen.getByRole('list', { name: 'Tokens read' }));
    expect(list.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['light-only', 'both']);
    // The Pins page lists tokens at the default mode, where `light-only` has no row: it is named, not linked.
    expect(list.queryByRole('button', { name: 'light-only' })).toBeNull();
    expect(list.getByRole('button', { name: 'both' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Pins layer' })).toBeInTheDocument();
  });
});
