import { MenuButton } from '@weasel-js/ui/components/MenuButton';
import { useSyncExternalStore } from 'react';

/** One page in a project's set of labs. */
export interface LabPage {
  /** The page's own URL, and how the switcher knows which page is open. A
   *  relative one resolves as its link does: against the document's `<base href>`
   *  where it has one, else against the open page. A
   *  hash route (`#/dev/tools`) names a page on the current document. The
   *  link drops a trailing `.html` (see `labRoutes` in `@weasel-js/labkit/vite`),
   *  except where another is left under it. */
  href: string;
  label: string;
}

/** Props for `<LabSwitcher>`. */
export interface LabSwitcherProps {
  /** The open page's title, shown as the control's own label. */
  title: string;
  pages: readonly LabPage[];
  /** Defaults to the current location. Pass it in tests, or to render a
   *  switcher for a page other than the one being viewed. A relative one, a
   *  hash-only one included, resolves against the document's base as a link
   *  to it would. */
  path?: string;
  className?: string;
}

/** A URL split into the document it names and the hash route on it, each without its query or trailing slash. A
 *  `.html` is dropped, and a directory's `index.html` names the directory. An extensionless `…/index` is a document
 *  of its own, `alias` naming its directory for when nothing is spelled `…/index`. */
interface Located {
  doc: string;
  alias?: string;
  route: string;
}

function locate(url: string): Located {
  const hash = url.indexOf('#');
  const trim = (part: string) => part.replace(/\?.*$/, '').replace(/\/$/, '');
  const route = hash < 0 ? '' : trim(url.slice(hash + 1));
  const path = trim(hash < 0 ? url : url.slice(0, hash));
  if (path.endsWith('.html'))
    return { doc: path.slice(0, -'.html'.length).replace(/\/index$/, ''), route };
  return path.endsWith('/index')
    ? { doc: path, alias: path.slice(0, -'/index'.length), route }
    : { doc: path, route };
}

/** The URL a page's link opens: `href` with a trailing `.html` dropped, and a
 *  directory's `index.html` dropped whole (`fastmoney.html` → `fastmoney`,
 *  `index.html` → `./`). Its query and hash are kept. An href naming another
 *  origin or scheme is left as given, since its server may not answer the
 *  shorter spelling, and so is `report.html.html`, whose shorter spelling names
 *  the file `report.html`. */
export function extensionlessHref(href: string): string {
  if (/^([a-z][a-z\d+.-]*:|\/\/)/i.test(href)) return href;
  const cut = href.search(/[?#]/);
  const path = cut < 0 ? href : href.slice(0, cut);
  const rest = cut < 0 ? '' : href.slice(cut);
  if (!path.endsWith('.html')) return href;
  const dir = /(^|\/)index\.html$/.test(path);
  const clean = dir ? path.slice(0, -'index.html'.length) : path.slice(0, -'.html'.length);
  if (clean.endsWith('.html')) return href;
  return (clean === '' ? './' : clean) + rest;
}

/** Where a page is resolved off the browser, and during hydration, which must agree with the server. */
const OFF_BROWSER = 'http://lab.invalid/';

/** Which of `pages` a path is on, or -1.
 *
 *  Matched on the end of the path so a query string, a trailing slash or a
 *  leftover `.html` cannot lose it: a project whose dev server maps `/stats`
 *  to `stats.html` serves both spellings, and a bookmark from before the URLs
 *  lost their extension still resolves to the same page.
 *
 *  Where several pages match, the longest match is the one marked, and of two as long the one spelled as the path is:
 *  at `/index` a page listed as `/index` wins over one listed as `/`, which `/index` names only where no page is
 *  spelled `/index`.
 *
 *  A page whose `href` carries a hash is a route on a single document and wins
 *  when the path's hash is that route or one under it. A page without one
 *  ignores the hash, so an in-page anchor does not lose it.
 *
 *  `path` resolves against the document's base, as a link to it would, so a hash-only path is a route on the open
 *  document. An href resolves as its rendered link does: against the document's `<base href>` where it has one, else
 *  against `path`. One on another origin than `path`'s names no page here. `''` reads as the root of no origin, on
 *  the server and in the browser alike. */
export function currentPage(path: string, pages: readonly LabPage[]): number {
  const live = typeof document !== 'undefined' && path !== '';
  const base = new URL(path, live ? document.baseURI : OFF_BROWSER);
  const linkBase = live && document.querySelector('base[href]') ? document.baseURI : base;
  const here = locate(base.pathname + base.search + base.hash);
  const target = (href: string) => {
    const to = new URL(href, linkBase);
    return to.origin === base.origin ? locate(to.pathname + to.search + to.hash) : undefined;
  };
  // Every other doc starts with `/`, so its suffix match ends on a segment; the root's is empty and would match all.
  const onDoc = (at: string, doc: string) => (doc === '' ? at === '' : at.endsWith(doc));
  /** How well `page`'s document matches the path's: longer first, then spelled alike over through an alias; null for
   *  no match. */
  const docScore = (page: Located): number | null => {
    let top: number | null = null;
    for (const [at, atExact] of [
      [here.doc, true],
      [here.alias, false],
    ] as const) {
      for (const [doc, docExact] of [
        [page.doc, true],
        [page.alias, false],
      ] as const) {
        if (at === undefined || doc === undefined || !onDoc(at, doc)) continue;
        const score = doc.length * 2 + (atExact && docExact ? 1 : 0);
        if (top === null || score > top) top = score;
      }
    }
    return top;
  };
  // The best match wins, so `/sub/stats` is not taken for `/stats` nor `#/dev/tools` for `#/dev`; ties go to the first.
  const best = (score: (page: Located, href: string) => number | null) => {
    let at = -1;
    let top = -1;
    pages.forEach((p, i) => {
      const page = target(p.href);
      const s = page === undefined ? null : score(page, p.href);
      if (s !== null && s > top) [at, top] = [i, s];
    });
    return at;
  };
  const routed = best((page, href) => {
    if (!href.includes('#')) return null;
    const doc = docScore(page);
    return doc !== null && (here.route === page.route || here.route.startsWith(`${page.route}/`))
      ? page.route.length * 1e6 + doc
      : null;
  });
  if (routed >= 0) return routed;
  return best((page, href) => (href.includes('#') ? null : docScore(page)));
}

/** A project's lab title, doubling as the way to reach its other labs.
 *
 *  The menu holds links, not a `<select>` and not buttons. These are separate
 *  documents, so an `href` is what gets middle-click, cmd-click and the back
 *  button for free; a select fires a change event and can do none of the
 *  three.
 *
 *  Pages accumulate -- a project grows a wall, a dashboard, an ingest page, a
 *  bench -- and a tab strip is the layout that stops working first. */
export function LabSwitcher({ title, pages, path, className }: LabSwitcherProps) {
  const here = useCurrentPage(pages, path);
  const titleClass = `lk-switcher-title${className ? ` ${className}` : ''}`;

  // One lab is not a set to choose from, and a disclosure arrow promising a
  // menu of itself is worse than no control.
  if (pages.length < 2) return <h1 className={titleClass}>{title}</h1>;

  // The open page stays in the list rather than being filtered out: a menu that
  // drops its current entry shifts every other one as you move between pages.
  return (
    <h1 className={titleClass}>
      <MenuButton
        bare
        label={title}
        items={pages.map((page, i) => ({
          value: page.href,
          label: page.label,
          href: extensionlessHref(page.href),
          current: i === here,
        }))}
      />
    </h1>
  );
}

/** Which of `pages` is open, as {@link currentPage} reads it (-1 for none), following Back, Forward, a hash
 *  link and a client router's `history.pushState` or `replaceState` without a reload: what a document holding several
 *  pages by hash route reads to show the one named. A router's push is heard through the Navigation API's
 *  `currententrychange`; in a browser without that API it shows on the next Back, Forward, hash change or render.
 *  `path` stands in for the location. */
export function useCurrentPage(pages: readonly LabPage[], path?: string): number {
  const location = useSyncExternalStore(onNavigate, locationNow, () => '');
  return currentPage(path ?? location, pages);
}

/** The open page's URL, absolute so a `<base>` cannot move it, or `''` off the browser. */
const locationNow = (): string => (typeof window === 'undefined' ? '' : window.location.href);

/** The Navigation API's own target, where the browser has one. */
interface NavigationEvents {
  addEventListener(type: 'currententrychange', listener: () => void): void;
  removeEventListener(type: 'currententrychange', listener: () => void): void;
}

/** Calls `changed` whenever the page's location moves within the document: Back, Forward, a hash link, and, where the
 *  Navigation API is, a router's `pushState` or `replaceState`. */
function onNavigate(changed: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const navigation = (window as { navigation?: NavigationEvents }).navigation;
  window.addEventListener('hashchange', changed);
  window.addEventListener('popstate', changed);
  navigation?.addEventListener('currententrychange', changed);
  return () => {
    window.removeEventListener('hashchange', changed);
    window.removeEventListener('popstate', changed);
    navigation?.removeEventListener('currententrychange', changed);
  };
}
