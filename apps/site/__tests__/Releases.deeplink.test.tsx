import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import type { ChangelogEntry, Release } from '@shared/releases';

// Its own file: a release's fetched entries are cached for the module's life.
const entry = (id: string): ChangelogEntry => ({ id, packages: ['core'], titleHtml: id, bodyHtml: '', tags: ['new'], rank: 0, pick: false });
const RELEASES: Release[] = [
  { version: '2.1.0', date: '2026-11-20T00:00:00Z', entries: [entry('newest a'), entry('newest b')] },
  { version: '2.0.0', date: '2026-11-01T00:00:00Z', entries: [entry('linked one')] },
];

vi.mock('virtual:changelogs', async () => ({
  default: (await import('@shared/releases')).indexReleases(RELEASES),
}));

const { Releases } = await import('../Releases');

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('holds back the entries of the release above a deep link, so nothing pushes it down once scrolled to', async () => {
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
  window.history.replaceState(null, '', '/?v=2.0.0#__releases');
  render(<Releases />);
  expect(await screen.findByText('linked one', { selector: '.ckd-release-entry *' })).toBeTruthy();
  const lead = screen.getByRole('heading', { level: 3, name: '2.1.0' }).closest('details')!;
  expect(lead.open).toBe(true);
  expect(lead.querySelector('.ckd-release-entry')).toBeNull();
  await userEvent.click(within(lead).getByRole('button', { name: 'Show all 2 changes' }));
  await waitFor(() => expect(lead.querySelectorAll('.ckd-release-entry')).toHaveLength(2));
});
