import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LabShell } from './LabShell';
import { currentPage, extensionlessHref, LabSwitcher, useCurrentPage } from './LabSwitcher';

const PAGES = [
  { href: '/corpus', label: 'Wall' },
  { href: '/stats', label: 'Dashboard' },
  { href: '/ingest', label: 'Ingestion' },
];

const open2 = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name: new RegExp(name) }));
const open = () => fireEvent.click(screen.getByRole('button', { name: /corpus stats/ }));

describe('currentPage', () => {
  it('matches a bare path', () => {
    expect(currentPage('/stats', PAGES)).toBe(1);
  });

  it('survives a query string, a trailing slash and a leftover extension', () => {
    // A dev server maps `/stats` to `stats.html` and serves both spellings, so
    // an old bookmark must still resolve to the same page.
    for (const path of ['/stats?kind=base', '/stats/', '/stats.html', '/lab/stats.html#top']) {
      expect(currentPage(path, PAGES)).toBe(1);
    }
  });

  it('matches a page at the root only on the root', () => {
    const pages = [
      { href: '/', label: 'Home' },
      { href: '/stats', label: 'Dashboard' },
    ];
    expect(currentPage('/stats', pages)).toBe(1);
    expect(currentPage('/', pages)).toBe(0);
    expect(currentPage('/index.html', pages)).toBe(0);
    expect(currentPage('/bench', pages)).toBe(-1);
  });

  it('marks a page whose name ends in two .html suffixes, with and without the page it shadows', () => {
    const twice = { href: 'report.html.html', label: 'Twice' };
    const once = { href: 'report.html', label: 'Once' };
    expect(currentPage('/report.html.html', [twice])).toBe(0);
    expect(currentPage('/report.html.html', [once, twice])).toBe(1);
    expect(currentPage('/report', [twice, once])).toBe(1);
    const pages = [once, twice];
    const linked = pages.map((page) => currentPage(`/${extensionlessHref(page.href)}`, pages));
    expect(linked).toEqual([0, 1]);
  });

  it('marks the page the path names over one whose path is a suffix of it', () => {
    const pages = [
      { href: '/stats', label: 'Stats' },
      { href: '/sub/stats', label: 'Sub stats' },
    ];
    expect(currentPage('/sub/stats', pages)).toBe(1);
    expect(currentPage('/stats', pages)).toBe(0);
    expect(currentPage('/lab/sub/stats', pages)).toBe(1);
  });

  it('marks the deepest hash route the path is on', () => {
    const pages = [
      { href: '#/dev', label: 'Dev' },
      { href: '#/dev/tools', label: 'Tools' },
    ];
    expect(currentPage('/#/dev/tools', pages)).toBe(1);
    expect(currentPage('/#/dev/tools/x', pages)).toBe(1);
    expect(currentPage('/#/dev/other', pages)).toBe(0);
  });

  it('reports -1 for a page that is not one of them', () => {
    expect(currentPage('/bench', PAGES)).toBe(-1);
  });

  it('resolves a relative href against the path before comparing', () => {
    const rel = [
      { href: './corpus', label: 'Wall' },
      { href: './effects', label: 'Effects' },
      { href: '../bench', label: 'Bench' },
    ];
    expect(currentPage('/effects', rel)).toBe(1);
    expect(currentPage('/lab/effects?kind=base#top', rel)).toBe(1);
    expect(currentPage('/lab/bench', [{ href: '../bench', label: 'Bench' }])).toBe(0);
    expect(currentPage('/lab/sub/bench', [{ href: '../bench', label: 'Bench' }])).toBe(-1);
    expect(currentPage('/lab/sub/', [{ href: '../bench', label: 'Bench' }])).toBe(-1);
    expect(currentPage('/lab/bench', [{ href: 'sub/../bench', label: 'Bench' }])).toBe(0);
  });

  it('matches an href carrying its own query, and a relative hash route', () => {
    const pages = [
      { href: './corpus?kind=base', label: 'Wall' },
      { href: '../app/#/dev/tools', label: 'Tools' },
    ];
    expect(currentPage('/lab/corpus', pages)).toBe(0);
    expect(currentPage('/lab/app/#/dev/tools', pages)).toBe(1);
    expect(currentPage('/lab/other/#/dev/tools', pages)).toBe(-1);
  });

  it('matches a full URL on this origin and never one on another', () => {
    const here = window.location.origin;
    expect(currentPage('/stats', [{ href: `${here}/stats`, label: 'Dashboard' }])).toBe(0);
    expect(
      currentPage('/stats', [{ href: 'https://elsewhere.invalid/stats', label: 'Away' }]),
    ).toBe(-1);
  });

  // One document serving its pages from the hash: every href shares a path, so
  // only the fragment can tell them apart.
  const ROUTES = [
    { href: '/app/', label: 'App' },
    { href: '#/dev/tools', label: 'Tools' },
    { href: '#/dev/registry', label: 'Registry' },
  ];

  it('tells hash routes on one document apart', () => {
    expect(currentPage('/app/#/dev/registry', ROUTES)).toBe(2);
    expect(currentPage('/app/#/dev/tools', ROUTES)).toBe(1);
  });

  it('matches a hash route through its own query and sub-routes', () => {
    expect(currentPage('/app/#/dev/tools?bundle=minimal', ROUTES)).toBe(1);
    expect(currentPage('/app/#/dev/tools/', ROUTES)).toBe(1);
    expect(currentPage('/app/#/dev/registry/tool/rect', ROUTES)).toBe(2);
    expect(currentPage('/app/#/dev/toolsets', ROUTES)).toBe(0);
  });

  it('falls back to the page without a hash when no route matches', () => {
    expect(currentPage('/app/', ROUTES)).toBe(0);
    expect(currentPage('/app/#/elsewhere', ROUTES)).toBe(0);
  });

  it('reads the hash off the current location by default', () => {
    window.history.replaceState(null, '', '/app/#/dev/registry');
    try {
      render(<LabSwitcher title="Registry" pages={ROUTES} />);
      open2('Registry');
      expect(screen.getByRole('menuitem', { name: 'Registry' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('follows the hash when it changes under a switcher already open', () => {
    window.history.replaceState(null, '', '/app/#/dev/registry');
    try {
      render(<LabSwitcher title="Registry" pages={ROUTES} />);
      act(() => {
        window.history.replaceState(null, '', '/app/#/dev/tools');
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
      open2('Registry');
      expect(screen.getByRole('menuitem', { name: 'Tools' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});

describe('currentPage with /index', () => {
  const root = { href: '/', label: 'Root' };
  const index = { href: '/index', label: 'Index' };

  it('marks the page spelled as the path, whatever the order', () => {
    for (const pages of [
      [root, index],
      [index, root],
    ]) {
      expect(pages[currentPage('/index', pages)]).toBe(index);
      expect(pages[currentPage('/', pages)]).toBe(root);
    }
  });

  it('reads /index as the root where no page is spelled that way', () => {
    expect(currentPage('/index', [root, { href: '/stats', label: 'Stats' }])).toBe(0);
  });

  it('keeps index.html naming its directory', () => {
    expect(currentPage('/index.html', [index, root])).toBe(1);
  });

  it('does the same under a subdirectory', () => {
    const dir = { href: '/lab/', label: 'Lab' };
    const sub = { href: '/lab/index', label: 'Lab index' };
    for (const pages of [
      [dir, sub],
      [sub, dir],
    ]) {
      expect(pages[currentPage('/lab/index', pages)]).toBe(sub);
      expect(pages[currentPage('/lab/', pages)]).toBe(dir);
    }
    expect(currentPage('/lab/index', [dir])).toBe(0);
  });
});

describe('currentPage against the document base', () => {
  const withBase = (href: string, run: () => void) => {
    const base = document.createElement('base');
    base.href = href;
    document.head.append(base);
    try {
      run();
    } finally {
      base.remove();
    }
  };

  it('reads a hash-only path as a route on the open document', () => {
    window.history.replaceState(null, '', '/app/');
    try {
      const pages = [
        { href: '/app/', label: 'App' },
        { href: '/app/#/dev/tools', label: 'Tools' },
      ];
      expect(currentPage('#/dev/tools', pages)).toBe(1);
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('resolves a relative href against an explicit <base>, as its link opens it', () => {
    window.history.replaceState(null, '', '/app/stats');
    try {
      const pages = [
        { href: './stats', label: 'Stats' },
        { href: './summary', label: 'Summary' },
      ];
      withBase('/reports/', () => {
        expect(currentPage(window.location.href, pages)).toBe(-1);
        expect(currentPage('/reports/summary', pages)).toBe(1);
      });
      expect(currentPage(window.location.href, pages)).toBe(0);
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('reads the live location whatever the base says', () => {
    window.history.replaceState(null, '', '/app/stats');
    try {
      withBase('/reports/', () => {
        const { result } = renderHook(() =>
          useCurrentPage([
            { href: '/reports/stats', label: 'Reports' },
            { href: '/app/stats', label: 'App' },
          ]),
        );
        expect(result.current).toBe(1);
      });
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('compares origins with the open page, not a base on another origin', () => {
    withBase('https://elsewhere.invalid/', () => {
      expect(currentPage(window.location.href, [{ href: '/', label: 'Root' }])).toBe(-1);
      expect(
        currentPage(window.location.href, [{ href: `${window.location.origin}/`, label: 'Root' }]),
      ).toBe(0);
    });
  });

  it("resolves '' as the server does, not as the live page", () => {
    window.history.replaceState(null, '', '/stats');
    try {
      expect(currentPage('', PAGES)).toBe(-1);
      expect(currentPage('', [{ href: '/', label: 'Root' }])).toBe(0);
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});

describe('useCurrentPage', () => {
  const ROUTES = [
    { href: '#/', label: 'Route' },
    { href: '#/scene', label: 'Scene' },
  ];

  it('follows a hash link and Back without a reload', () => {
    window.history.replaceState(null, '', '/lab/#/');
    try {
      const { result } = renderHook(() => useCurrentPage(ROUTES));
      expect(result.current).toBe(0);
      act(() => {
        window.history.replaceState(null, '', '/lab/#/scene');
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
      expect(result.current).toBe(1);
      act(() => {
        window.history.replaceState(null, '', '/lab/#/');
        window.dispatchEvent(new PopStateEvent('popstate'));
      });
      expect(result.current).toBe(0);
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});

describe('<LabSwitcher>', () => {
  it('shows the title and nothing else until it is opened', () => {
    render(<LabSwitcher title="corpus stats" pages={PAGES} path="/stats" />);
    expect(screen.getByRole('button', { name: /corpus stats/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens a menu of every lab, the open one included', () => {
    // Filtering the current page out shifts every other entry as you move
    // between pages, so it stays and is marked instead.
    render(<LabSwitcher title="corpus stats" pages={PAGES} path="/stats" />);
    open();
    const items = screen.getAllByRole('menuitem');
    expect(items.map((i) => i.textContent)).toEqual(['Wall', 'Dashboard', 'Ingestion']);
    expect(items[1]).toHaveAttribute('aria-current', 'page');
  });

  it('offers real links, so cmd-click and the back button keep working', () => {
    // These are separate documents. A <select> would fire a change event and
    // get none of the three for free.
    render(<LabSwitcher title="corpus stats" pages={PAGES} path="/stats" />);
    open();
    expect(screen.getByRole('menuitem', { name: 'Wall' }).tagName).toBe('A');
    expect(screen.getByRole('menuitem', { name: 'Wall' })).toHaveAttribute('href', '/corpus');
  });

  it('closes on Escape and on a press outside it', () => {
    render(
      <div>
        <LabSwitcher title="corpus stats" pages={PAGES} path="/stats" />
        <button type="button">elsewhere</button>
      </div>,
    );
    open();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();

    open();
    const elsewhere = screen.getByRole('button', { name: 'elsewhere', hidden: true });
    fireEvent.pointerDown(elsewhere, { button: 0 });
    fireEvent.pointerUp(elsewhere, { button: 0 });
    fireEvent.click(elsewhere, { button: 0 });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('stays a plain heading when there is nowhere to switch to', () => {
    // A disclosure arrow promising a menu of the page you are already on is
    // worse than no control.
    render(<LabSwitcher title="corpus stats" pages={PAGES.slice(1, 2)} path="/stats" />);
    expect(screen.getByRole('heading', { name: 'corpus stats' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('<LabShell> with pages', () => {
  it('turns its title into the switcher', () => {
    render(
      <LabShell title="corpus stats" pages={PAGES} path="/stats">
        body
      </LabShell>,
    );
    expect(screen.getByRole('button', { name: /corpus stats/ })).toBeInTheDocument();
  });

  it('leaves the title alone when no pages are given', () => {
    render(<LabShell title="corpus stats">body</LabShell>);
    expect(screen.getByRole('heading', { name: 'corpus stats' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /corpus stats/ })).toBeNull();
  });
});

describe('extensionlessHref', () => {
  it('drops a trailing .html, keeping the query and hash', () => {
    expect(extensionlessHref('fastmoney.html')).toBe('fastmoney');
    expect(extensionlessHref('./lab/snap.html')).toBe('./lab/snap');
    expect(extensionlessHref('/stats.html?kind=base#top')).toBe('/stats?kind=base#top');
  });

  it('turns an index.html into its directory', () => {
    expect(extensionlessHref('index.html')).toBe('./');
    expect(extensionlessHref('./index.html')).toBe('./');
    expect(extensionlessHref('../index.html?x=1')).toBe('../?x=1');
    expect(extensionlessHref('/lab/index.html')).toBe('/lab/');
    expect(extensionlessHref('/reindex.html')).toBe('/reindex');
  });

  it('keeps the whole href of a page whose shorter spelling names another file', () => {
    expect(extensionlessHref('report.html.html')).toBe('report.html.html');
    expect(extensionlessHref('./index.html.html?x=1#top')).toBe('./index.html.html?x=1#top');
  });

  it('leaves alone an href with no .html, a hash route, and another origin', () => {
    for (const href of [
      './',
      'snap',
      '/corpus',
      '#/dev/tools',
      'notes.html.txt',
      'https://elsewhere.invalid/a.html',
      '//elsewhere.invalid/a.html',
    ]) {
      expect(extensionlessHref(href)).toBe(href);
    }
  });

  it('is what the switcher links to, while the open page still matches', () => {
    const pages = [
      { href: './', label: 'Board' },
      { href: 'fastmoney.html', label: 'Fast money' },
    ];
    render(<LabSwitcher title="gg" pages={pages} path="/fastmoney" />);
    fireEvent.click(screen.getByRole('button', { name: /gg/ }));
    const fast = screen.getByRole('menuitem', { name: 'Fast money' });
    expect(fast).toHaveAttribute('href', 'fastmoney');
    expect(fast).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('menuitem', { name: 'Board' })).toHaveAttribute('href', './');
  });
});
