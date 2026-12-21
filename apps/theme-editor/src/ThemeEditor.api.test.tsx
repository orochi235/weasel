import './labTestSetup';
import { cleanup, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeEditor } from './ThemeEditor';
import type { ThemeApi } from './theme/api';
import { weasel } from './theme/fixtures';
import type { StoredTheme } from '@weasel-js/theme/engine';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// The base each workbench mounted with.
const mounted = vi.hoisted(() => [] as (string | null)[]);
vi.mock('./ThemeWorkbench', () => ({
  ThemeWorkbench: ({ start }: { start: { baseHash: string | null } }) => {
    useState(() => mounted.push(start.baseHash));
    return null;
  },
}));

const apiAt = (hash: string): ThemeApi => {
  const stored: StoredTheme = { name: 'weasel', hash, emits: true, definition: weasel };
  return { list: async () => [stored], get: async () => stored, put: vi.fn() };
};

describe('<ThemeEditor> handed another api', () => {
  afterEach(() => {
    cleanup();
    mounted.length = 0;
  });

  it("opens the theme as the new api has it, saving over that api's revision", async () => {
    const view = renderWithIcons(<ThemeEditor api={apiAt('h1')} />);
    await waitFor(() => expect(mounted).toEqual(['h1']));
    view.rerender(<ThemeEditor api={apiAt('h2')} />);
    await waitFor(() => expect(mounted).toEqual(['h1', 'h2']));
  });
});
