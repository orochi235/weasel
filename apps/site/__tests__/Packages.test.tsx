import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMOS } from '../registry';
import { App } from '../App';
import { WeaselDemos } from '../WeaselDemos';
import { PACKAGES, PACKAGES_BY_NAME, demosOf } from '../Packages/catalog';
// Loaded at collection so `lazy()` resolves from the module cache inside a test's timeout.
import '../Packages/Packages';
import '../Shell';
import { renderWithIcons } from '../testIcons';
import { PROJECT } from '../../../scripts/lib/reference/fixture';
import { readProject } from '../../../scripts/lib/reference/project';

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
      root = null;
      rootMargin = '';
      thresholds = [];
    },
  );
});

const go = (hash: string) => window.history.replaceState(null, '', `/${hash}`);
const main = () => within(screen.getByRole('main'));
const heading = async (level: number, name: string | RegExp) =>
  waitFor(() => expect(main().getByRole('heading', { level, name })).toBeTruthy(), { timeout: 5000 });

beforeEach(() => go(''));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the package pages', () => {
  it('lists every published package at #pkg, each linked to its page', async () => {
    go('#pkg');
    renderWithIcons(<WeaselDemos />);
    await heading(2, 'Packages');
    expect(main().getAllByRole('listitem')).toHaveLength(PACKAGES.length);
    expect(main().getByRole('link', { name: 'geom' }).getAttribute('href')).toBe('#pkg/geom');
  });

  it('opens a package on its overview: its entries from the manifest, then its README', async () => {
    go('#pkg/geom');
    renderWithIcons(<WeaselDemos />);
    await heading(2, 'geom');
    // The scope over the title leads back to the index.
    expect(main().getByRole('link', { name: '@weasel-js/' }).getAttribute('href')).toBe('#pkg');
    expect(main().getByRole('link', { name: '@weasel-js/geom/booleans' }).getAttribute('href')).toBe(
      '#pkg/geom/reference/booleans',
    );
    await heading(3, 'Install');
    expect(main().getByRole('link', { name: 'Overview' }).getAttribute('aria-current')).toBe('page');
  });

  it('opens a guide by its slug, titled from the file\'s heading', async () => {
    go('#pkg/geom/guides/paths');
    renderWithIcons(<WeaselDemos />);
    await heading(3, 'Working with paths');
    expect(main().getByRole('link', { name: 'Guides' }).getAttribute('aria-current')).toBe('page');
  });

  it('scrolls to the README section an address names once the README has loaded', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');
    go('#pkg/labkit/overview/auto');
    renderWithIcons(<WeaselDemos />);
    await waitFor(() => expect(scrolled.mock.contexts.map((el) => (el as Element).id)).toContain('pkg/labkit/overview/auto'), { timeout: 5000 });
    expect(main().getByRole('link', { name: 'Overview' }).getAttribute('aria-current')).toBe('page');
    scrolled.mockRestore();
  });

  it('opens an address naming a section the README lacks at the page', async () => {
    go('#pkg/geom/overview/no-such-section');
    renderWithIcons(<WeaselDemos />);
    await heading(3, 'Install');
  });

  it('lists the demos that import a package, each a link to the demo', async () => {
    const filed = DEMOS.find((demo) => demo.package === 'geom')!;
    go('#pkg/geom/demos');
    renderWithIcons(<WeaselDemos />);
    await heading(2, 'geom');
    expect(main().getByRole('link', { name: filed.title }).getAttribute('href')).toBe(`#${filed.id}`);
  });

  it('leaves a tab off a package that has nothing for it', async () => {
    const bare = PACKAGES.find((pkg) => pkg.guides.length === 0)!;
    go(`#pkg/${bare.name}`);
    renderWithIcons(<WeaselDemos />);
    await heading(2, bare.name);
    expect(main().queryByRole('link', { name: 'Guides' })).toBeNull();
    expect(main().getByRole('link', { name: 'Reference' })).toBeTruthy();
  });

  it('says the reference is loading while it is fetched, in the status that later reports the outcome', async () => {
    let answer!: (response: Response) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => { answer = resolve; })));
    go('#pkg/gestures/reference');
    renderWithIcons(<WeaselDemos />);
    const status = await waitFor(() => main().getByRole('status'), { timeout: 5000 });
    expect(status.textContent).toBe('The reference is loading.');
    answer(new Response('busy', { status: 503 }));
    await waitFor(() => expect(main().getByRole('status').textContent).toMatch(/could not be loaded/), { timeout: 5000 });
    expect(main().getByRole('status')).toBe(status);
  });

  it('says the reference is not built when the site has none to fetch', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('not built', { status: 404 })));
    go('#pkg/gestures/reference');
    renderWithIcons(<WeaselDemos />);
    await waitFor(() => expect(main().getByRole('status').textContent).toMatch(/has not been built/), { timeout: 5000 });
  });

  it('says a reference could not be loaded when the server fails, and fetches it again on return', async () => {
    const fetch = vi.fn(async () => new Response('busy', { status: 503 }));
    vi.stubGlobal('fetch', fetch);
    go('#pkg/geom/reference');
    renderWithIcons(<WeaselDemos />);
    await waitFor(() => expect(main().getByRole('status').textContent).toMatch(/could not be loaded/), { timeout: 5000 });
    cleanup();
    renderWithIcons(<WeaselDemos />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2), { timeout: 5000 });
  });

  it('says a reference could not be loaded when it is not one, and fetches it again on return', async () => {
    // Each its own package: a failed load is forgotten only once it settles.
    const bodies = { text: 'null', svg: '{"modules":', stroke: '{"package":"stroke"}' };
    for (const [pkg, body] of Object.entries(bodies)) {
      const fetch = vi.fn(async () => new Response(body, { headers: { 'content-type': 'application/json' } }));
      vi.stubGlobal('fetch', fetch);
      go(`#pkg/${pkg}/reference`);
      renderWithIcons(<WeaselDemos />);
      await waitFor(() => expect(main().getByRole('status').textContent, body).toMatch(/could not be loaded/), { timeout: 5000 });
      cleanup();
      renderWithIcons(<WeaselDemos />);
      await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2), { timeout: 5000 });
      cleanup();
    }
  });

  it('says a reference could not be loaded when it is another package\'s, or malformed deep inside', async () => {
    const [geom] = readProject(PROJECT);
    const noDoc = structuredClone(geom!) as { modules: { doc?: unknown }[] };
    delete noDoc.modules[0]!.doc;
    const bodies = { core: geom, geom: noDoc };
    for (const [pkg, body] of Object.entries(bodies)) {
      vi.stubGlobal('fetch', vi.fn(async () => Response.json(body)));
      go(`#pkg/${pkg}/reference`);
      renderWithIcons(<WeaselDemos />);
      await waitFor(() => expect(main().getByRole('status').textContent, pkg).toMatch(/could not be loaded/), { timeout: 5000 });
      cleanup();
    }
  });

  it('shows a rebuilt reference when the page reopens', async () => {
    const [geom] = readProject(PROJECT);
    const said = (text: string) => {
      const json = structuredClone(geom!);
      json.modules[0]!.doc = [{ kind: 'html', html: `<p>${text}</p>` }];
      return json;
    };
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(said('Before the rebuild.'))));
    go('#pkg/geom/reference');
    renderWithIcons(<WeaselDemos />);
    await waitFor(() => expect(main().getByText('Before the rebuild.')).toBeTruthy(), { timeout: 5000 });
    cleanup();
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(said('After the rebuild.'))));
    renderWithIcons(<WeaselDemos />);
    await waitFor(() => expect(main().getByText('After the rebuild.')).toBeTruthy(), { timeout: 5000 });
    cleanup();
    // A refetch that finds nothing says so rather than showing the reference it replaced.
    vi.stubGlobal('fetch', vi.fn(async () => new Response('not built', { status: 404 })));
    renderWithIcons(<WeaselDemos />);
    await waitFor(() => expect(main().getByRole('status').textContent).toMatch(/has not been built/), { timeout: 5000 });
  });

  it('fetches a reference again once the page reopens after it was not built', async () => {
    const fetch = vi.fn(async () => new Response('not built', { status: 404 }));
    vi.stubGlobal('fetch', fetch);
    go('#pkg/history/reference');
    renderWithIcons(<WeaselDemos />);
    await waitFor(() => expect(main().getByRole('status').textContent).toMatch(/has not been built/), { timeout: 5000 });
    cleanup();
    renderWithIcons(<WeaselDemos />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2), { timeout: 5000 });
  });

  it('shows the front page for a package that does not exist', async () => {
    go('#pkg/no-such-package');
    renderWithIcons(<App />);
    expect(await screen.findByRole('link', { name: /get started/i })).toBeTruthy();
    expect(window.location.hash).toBe('');
  });
});

describe('the sidebar', () => {
  it('links a package heading to that package\'s page', () => {
    go(`#${DEMOS[0].id}`);
    renderWithIcons(<WeaselDemos />);
    const heading = within(screen.getByRole('complementary')).getByRole('heading', { level: 3, name: 'geom' });
    expect(within(heading).getByRole('link').getAttribute('href')).toBe('#pkg/geom');
  });
});

// Which demos a package page lists is derived from imports. The registry files a demo under at most
// one package by hand, and that filing must agree with the derivation, not stand beside it.
describe('the demos derived for a package', () => {
  it('include every demo the registry files under it', () => {
    const missing = DEMOS.filter((demo) => {
      if (!demo.package) return false;
      const pkg = PACKAGES_BY_NAME.get(demo.package);
      return !pkg || !demosOf(pkg).includes(demo);
    });
    expect(missing.map((demo) => `${demo.id} (${demo.package})`)).toEqual([]);
  });

  it('lead with the ones filed under it', () => {
    const geom = demosOf(PACKAGES_BY_NAME.get('geom')!);
    const firstOther = geom.findIndex((demo) => demo.package !== 'geom');
    const filed = geom.filter((demo) => demo.package === 'geom');
    expect(filed.length).toBeGreaterThan(0);
    expect(firstOther === -1 ? geom.length : firstOther).toBe(filed.length);
  });
});
