/**
 * The addresses of the site's package pages, as URL hashes without the `#`.
 * The build writes them into reference links and the site reads them back, so
 * both sides use this one grammar:
 *
 *   pkg                                 every package
 *   pkg/<package>                       a package's overview
 *   pkg/<package>/overview/<section>    a section of its README
 *   pkg/<package>/guides/<slug>         one of its guides
 *   pkg/<package>/guides/<slug>/<section>  a section of one
 *   pkg/<package>/reference             its API reference
 *   pkg/<package>/reference/<path>      a module of it, or one export
 *   pkg/<package>/demos                 the demos that import it
 *
 * Each segment after the tab is percent-encoded, so a guide named `Getting started` or an export named
 * `$el` survives the browser, which serializes the hash that way. An unencoded hand-written link still
 * reads as itself.
 *
 * A section is a heading's slug, as GitHub writes it (`#auto`): the build turns a README's or a guide's
 * `#auto` link into its section's address, and gives the heading that address as its id.
 */

/** The hash of the page that lists every package. */
export const PACKAGES_ID = 'pkg';

const PREFIX = `${PACKAGES_ID}/`;

export const PACKAGE_TABS = ['overview', 'guides', 'reference', 'demos'] as const;
export type PackageTab = (typeof PACKAGE_TABS)[number];

export interface PackageRoute {
  /** Unscoped package name, `geom`. */
  readonly package: string;
  readonly tab: PackageTab;
  /** What follows the tab: a guide's slug, or a reference path. Empty for the tab itself. */
  readonly rest: string;
  /** The heading of the overview's README or of a guide the address names, by its slug; empty for none. */
  readonly section: string;
}

/** The package page a hash names, or `null` for a hash that is not one. */
export function parsePackageRoute(id: string): PackageRoute | null {
  if (!id.startsWith(PREFIX)) return null;
  const [name, tab = 'overview', ...after] = id.slice(PREFIX.length).replace(/\/+$/, '').split('/');
  if (!name || !isTab(tab)) return null;
  const path = after.map(decodeSegment);
  switch (tab) {
    case 'reference':
      return { package: name, tab, rest: path.join('/'), section: '' };
    case 'overview':
      return path.length > 1 ? null : { package: name, tab, rest: '', section: path[0] ?? '' };
    case 'guides':
      return path.length > 2 ? null : { package: name, tab, rest: path[0] ?? '', section: path[1] ?? '' };
    case 'demos':
      return path.length > 0 ? null : { package: name, tab, rest: '', section: '' };
  }
}

/** A segment as written before it was encoded. A malformed escape, `%E0`, is kept as it stands. */
function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

function isTab(tab: string): tab is PackageTab {
  return (PACKAGE_TABS as readonly string[]).includes(tab);
}

/**
 * The hash of one of a package's tabs. The overview is the package's own address.
 *
 * @param rest a guide's slug, or a reference path; ignored on the other tabs
 * @param section a heading's slug on the overview or a guide; a guide's needs its slug
 */
export function packageRoute(name: string, tab: PackageTab = 'overview', rest = '', section = ''): string {
  switch (tab) {
    case 'overview':
      return section ? `${PREFIX}${name}/overview/${encodeURIComponent(section)}` : PREFIX + name;
    case 'guides': {
      if (section && !rest) throw new Error(`packageRoute: a section of a guide of ${name} needs the guide's slug`);
      const slug = rest ? `/${encodeURIComponent(rest)}` : '';
      return `${PREFIX}${name}/guides${slug}${section ? `/${encodeURIComponent(section)}` : ''}`;
    }
    case 'reference':
      return `${PREFIX}${name}/reference${rest ? `/${encodePath(rest)}` : ''}`;
    case 'demos':
      return `${PREFIX}${name}/demos`;
  }
}

/**
 * The hash of one export's reference page.
 *
 * @param module the subpath entry it is exported from, `booleans`; empty for the package's root entry
 */
export function symbolRoute(name: string, module: string, symbol: string): string {
  return packageRoute(name, 'reference', module ? `${module}/${symbol}` : symbol);
}

/**
 * A reference path split into the module and the export it names. A path that
 * is itself a module's name is that module's index, which is why the caller
 * says which modules exist.
 */
export function splitReferencePath(
  rest: string,
  modules: readonly string[],
): { module: string; symbol: string | null } {
  if (rest === '' || modules.includes(rest)) return { module: rest, symbol: null };
  const at = rest.lastIndexOf('/');
  return at === -1 ? { module: '', symbol: rest } : { module: rest.slice(0, at), symbol: rest.slice(at + 1) };
}
