import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import type { ChangelogEntry, Release, Tag } from '@shared/releases';

const entry = (id: string, tags: Tag[]): ChangelogEntry => ({
  id, packages: ['core'], titleHtml: id, bodyHtml: '', tags, rank: 0, pick: false,
});

const RELEASES: Release[] = [
  {
    version: 'Unreleased',
    entries: [entry('a', ['new', 'api']), entry('b', ['fix']), entry('c', ['fix'])],
  },
];

vi.mock('virtual:changelogs', async () => ({
  default: (await import('@shared/releases')).indexReleases(RELEASES),
}));

const { Releases } = await import('../Releases');

afterEach(cleanup);

it('counts only what is listed, and the total above its per-group breakdown once fixes are', async () => {
  render(<Releases />);
  expect(screen.getByText('1 change')).toBeTruthy();
  expect(screen.queryByText(/fixes$/)).toBeNull();
  await userEvent.click(screen.getByRole('switch'));
  expect(screen.getByText('3 changes')).toBeTruthy();
  expect(screen.getByText('1 new · 2 fixes')).toBeTruthy();
});
