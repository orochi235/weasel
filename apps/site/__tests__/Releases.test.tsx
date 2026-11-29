import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Release } from '@shared/releases';

// The real module is built from every package's CHANGELOG, so its contents
// change with each release. These fixtures pin the behavior instead.
const RELEASES: Release[] = [
  {
    version: 'Unreleased',
    entries: [
      { id: 'a', packages: ['core', 'text'], titleHtml: 'px sizes', bodyHtml: '', tags: ['new'], rank: 0, pick: false },
      { id: 'b', packages: ['bidi'], titleHtml: 'bidi only', bodyHtml: '', tags: ['new'], rank: 0, pick: false },
    ],
  },
  {
    version: '1.5.0',
    date: '2026-09-14T00:00:00Z',
    entries: [
      { id: 'c', packages: ['core'], titleHtml: 'core only', bodyHtml: '', tags: ['new'], rank: 0, pick: false },
      {
        id: 'd',
        packages: ['svg', 'ui'],
        titleHtml: 'svg and ui',
        bodyHtml: '<p>the long account</p>',
        tags: ['new'], rank: 0, pick: false,
      },
    ],
  },
];

vi.mock('virtual:changelogs', async () => ({
  default: (await import('@shared/releases')).indexReleases(RELEASES),
}));

const { Releases } = await import('../Releases');

const chips = () => screen.getByRole('group', { name: 'Filter by package' });
const chip = (name: string) => within(chips()).getByRole('button', { name: new RegExp(`^${name}`) });
// The entry's own prose, not the listitem, whose textContent also runs the
// package chips together.
// A release's entries load when it opens, so wait for the first one.
const titles = async () => {
  await waitFor(() => expect(document.querySelector('.ckd-release-entry')).not.toBeNull());
  return [...document.querySelectorAll('.ckd-release-entry')].map(
    (li) => li.querySelector('.ckd-release-title')?.textContent,
  );
};
const versions = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
// Only the first release starts open, and a closed one mounts no entries.
async function openAll() {
  for (const h of screen.getAllByRole('heading', { level: 3 })) {
    if (!h.closest('details')?.open) await userEvent.click(h);
  }
}

beforeEach(() => {
  window.history.replaceState(null, '', '/');
});
afterEach(cleanup);

describe('the package filter', () => {
  it('offers every package that appears anywhere, with its entry count', () => {
    render(<Releases />);
    // Sorted, and `core` is named by two entries across two releases.
    expect(within(chips()).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'All',
      'bidi1',
      'core2',
      'svg1',
      'text1',
      'ui1',
    ]);
  });

  it('starts unfiltered, with All pressed', async () => {
    render(<Releases />);
    expect(chip('All')).toHaveAttribute('aria-pressed', 'true');
    await openAll();
    expect(await titles()).toHaveLength(4);
  });

  it('keeps only the entries naming the chosen package', async () => {
    render(<Releases />);
    await userEvent.click(chip('text'));
    expect(await titles()).toEqual(['px sizes']);
  });

  it('drops a release with nothing left in it', async () => {
    render(<Releases />);
    // `text` appears only in Unreleased, so 1.5.0 should not render at all.
    expect(versions()).toEqual(['Unreleased', '1.5.0']);
    await userEvent.click(chip('text'));
    expect(versions()).toEqual(['Unreleased']);
  });

  it('opens whichever release the filter leaves first', async () => {
    render(<Releases />);
    // `svg` appears only in 1.5.0, which starts closed.
    await userEvent.click(chip('svg'));
    expect(versions()).toEqual(['1.5.0']);
    expect(await titles()).toEqual(['svg and ui']);
  });

  it('unions two packages rather than intersecting them', async () => {
    render(<Releases />);
    await userEvent.click(chip('text'));
    await userEvent.click(chip('bidi'));
    // Intersecting would leave nothing: no entry names both.
    expect(await titles()).toHaveLength(2);
    expect(screen.getByText('2 changes in bidi, text')).toBeTruthy();
  });

  it('toggles a chip back off', async () => {
    render(<Releases />);
    await userEvent.click(chip('text'));
    await userEvent.click(chip('text'));
    expect(chip('All')).toHaveAttribute('aria-pressed', 'true');
    await openAll();
    expect(await titles()).toHaveLength(4);
  });

  it('clears everything when All is chosen', async () => {
    render(<Releases />);
    await userEvent.click(chip('text'));
    await userEvent.click(chip('bidi'));
    await userEvent.click(chip('All'));
    await openAll();
    expect(await titles()).toHaveLength(4);
    expect(window.location.search).toBe('');
  });

  it('filters from an entry chip too, so a change pivots to its package', async () => {
    render(<Releases />);
    const entry = await screen.findByText('px sizes').then((t) => t.closest('li')!);
    await userEvent.click(within(entry).getByRole('button', { name: 'text' }));
    expect(await titles()).toEqual(['px sizes']);
  });
});

describe('the filter in the URL', () => {
  it('writes the selection to a pkg query param', async () => {
    render(<Releases />);
    await userEvent.click(chip('text'));
    expect(new URLSearchParams(window.location.search).get('pkg')).toBe('text');
  });

  it('leaves the hash alone, because the hash is the app router', async () => {
    window.history.replaceState(null, '', '/#__releases');
    render(<Releases />);
    await userEvent.click(chip('core'));
    expect(window.location.hash).toBe('#__releases');
  });

  it('restores a selection present at mount', async () => {
    window.history.replaceState(null, '', '/?pkg=bidi,text');
    render(<Releases />);
    expect(chip('bidi')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('text')).toHaveAttribute('aria-pressed', 'true');
    expect(await titles()).toHaveLength(2);
  });

  it('filters by only the packages it lists, and keeps the rest in the URL for the other release page', async () => {
    window.history.replaceState(null, '', '/?pkg=nonesuch,bidi');
    render(<Releases />);
    expect(chip('bidi')).toHaveAttribute('aria-pressed', 'true');
    expect(await titles()).toEqual(['bidi only']);
    expect(new URLSearchParams(window.location.search).get('pkg')).toBe('nonesuch,bidi');
    await userEvent.click(chip('bidi'));
    expect(new URLSearchParams(window.location.search).get('pkg')).toBe('nonesuch');
    expect(versions()).toEqual(['Unreleased', '1.5.0']);
  });
});

describe('an entry with a body', () => {
  it('shows its title and folds the body away until the title is clicked', async () => {
    render(<Releases />);
    // 1.5.0 is closed at first, as is the change inside it.
    await userEvent.click(screen.getByRole('heading', { level: 3, name: '1.5.0' }));
    const change = (await screen.findByText('svg and ui')).closest('details');
    expect(change?.open).toBe(false);
    expect(screen.queryByText('the long account')).toBeNull();
    await userEvent.click(screen.getByText('svg and ui'));
    expect(change?.open).toBe(true);
    expect(screen.getByText('the long account')).toBeTruthy();
  });

  it('leaves a title-only entry as plain text', async () => {
    render(<Releases />);
    await openAll();
    expect((await screen.findByText('core only')).closest('.ckd-release-change')).toBeNull();
  });
});

describe('a version named in the URL', () => {
  it('is scrolled to once, not again when a filter change remounts its section', async () => {
    const scrolled: string[] = [];
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
      scrolled.push(this.querySelector('h3')?.textContent ?? '');
    });
    window.history.replaceState(null, '', '/?v=1.5.0#__releases');
    render(<Releases />);
    await userEvent.click(chip('bidi'));
    expect(versions()).toEqual(['Unreleased']);
    await userEvent.click(chip('bidi'));
    expect(versions()).toEqual(['Unreleased', '1.5.0']);
    expect(scrolled).toEqual(['1.5.0']);
    expect(screen.getByRole('heading', { level: 3, name: '1.5.0' }).closest('details')!.open).toBe(false);
    vi.restoreAllMocks();
  });

  it('is dropped from the URL once the filter hides it, and stays dropped', async () => {
    window.history.replaceState(null, '', '/?v=1.5.0#__releases');
    render(<Releases />);
    await userEvent.click(chip('bidi'));
    expect(new URLSearchParams(window.location.search).get('v')).toBeNull();
    await userEvent.click(chip('bidi'));
    expect(new URLSearchParams(window.location.search).get('v')).toBeNull();
  });

  it('is dropped at mount when the filter beside it hides it', () => {
    window.history.replaceState(null, '', '/?pkg=bidi&v=1.5.0#__releases');
    render(<Releases />);
    expect(window.location.search).toBe('?pkg=bidi');
  });
});
