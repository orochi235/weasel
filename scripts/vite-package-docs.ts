import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import type { PluginOption } from 'vite';
import type { PackageDoc, PackageInfo } from '../apps/shared/packageDocs.ts';
import { PACKAGES_ID, packageRoute } from '../apps/shared/packageRoutes.ts';
import { publicEntries } from '../typedoc/packageOptions.mjs';
import { blobUrl } from '../typedoc/sourceLinks.mjs';
import { namedSpecifiers, packageOf } from './lib/imports.mjs';
import { type DocumentAddresses, blocksOf, splitTitle } from './lib/markdownBlocks.ts';
import { publishableWorkspaces } from './lib/workspaces.mjs';
import { tabsFor } from './vite-demo-sources.ts';
import { packageDir, workspaceOf } from './lib/package-dirs.mjs';

const SCOPE = '@weasel-js/';
/** Where a package keeps its guides, relative to the package. One Markdown file each. */
export const GUIDES_DIR = 'docs/guides';
const DEMOS_DIR = 'apps/site/demos';

/**
 * Virtual modules behind the site's package pages (`apps/site/Packages/`):
 *
 *   import PACKAGES from 'virtual:package-docs';
 *   // → PackageEntry[]: every published package's manifest facts, guide
 *   //   titles, and the demos that import it, each with a `load()`.
 *
 * `load()` is a dynamic import of `virtual:package-doc:<name>.js`, that
 * package's README and guides as rendered blocks, so prose is fetched for the
 * one package a visitor opens.
 *
 * Nothing here is listed by hand. A package gets a page by being published, a
 * guide by being a file under `docs/guides/`, and a demo by importing the package.
 */
export function packageDocs(opts: { root?: string } = {}): PluginOption {
  const INDEX_ID = 'virtual:package-docs';
  const RESOLVED_INDEX = '\0' + INDEX_ID;
  // The trailing `.js` keeps vite's transforms from claiming a package named for a file type.
  const DOC_PREFIX = 'virtual:package-doc:';
  const DOC_SUFFIX = '.js';
  const RESOLVED_DOC_PREFIX = '\0' + DOC_PREFIX;
  const root = opts.root ?? process.cwd();

  return {
    name: 'package-docs',
    resolveId(id) {
      if (id === INDEX_ID) return RESOLVED_INDEX;
      if (id.startsWith(DOC_PREFIX)) return '\0' + id;
      return null;
    },
    load(id) {
      if (id === RESOLVED_INDEX) {
        const entries = packageInfos(root).map((info) => {
          const doc = JSON.stringify(DOC_PREFIX + info.name + DOC_SUFFIX);
          return `  { ...${JSON.stringify(info)}, load: () => import(${doc}).then((m) => m.default) }`;
        });
        return `export default [\n${entries.join(',\n')},\n];\n`;
      }
      if (id.startsWith(RESOLVED_DOC_PREFIX)) {
        const name = id.slice(RESOLVED_DOC_PREFIX.length, -DOC_SUFFIX.length);
        return `export default ${JSON.stringify(packageDoc(root, name))};`;
      }
      return null;
    },
    configureServer(server) {
      // A README, a changelog, a guide, a manifest, or a demo's imports: any of them changes what these modules say.
      server.watcher.on('all', (_event, file) => {
        const rel = relative(root, file).replace(/\\/g, '/');
        const pkg = packageFile(rel, /^(?:README\.md|CHANGELOG\.md|package\.json|docs\/guides\/)/)?.pkg;
        if (!pkg && !rel.startsWith(`${DEMOS_DIR}/`)) return;
        const ids = pkg ? [RESOLVED_INDEX, RESOLVED_DOC_PREFIX + pkg + DOC_SUFFIX] : [RESOLVED_INDEX];
        for (const modId of ids) {
          const mod = server.moduleGraph.getModuleById(modId);
          if (mod) server.moduleGraph.invalidateModule(mod);
        }
      });
    },
  };
}

/** The oldest version a package's changelog has a section for, or null with no changelog. */
export function firstRelease(dir: string): string | null {
  const file = join(dir, 'CHANGELOG.md');
  if (!existsSync(file)) return null;
  const versions = [...readFileSync(file, 'utf8').matchAll(/^##\s+\[?v?(\d+\.\d+\.\d+[^\]\s]*)/gm)].map((m) => m[1]!);
  return versions.at(-1) ?? null;
}

/** Every published package's facts, by name. */
export function packageInfos(root: string): PackageInfo[] {
  const demos = demosByPackage(root);
  return publishableWorkspaces(root)
    .map(({ dir, manifest }) => {
      const name = basename(dir);
      const deps = { ...(manifest.dependencies as object), ...(manifest.peerDependencies as object) };
      return {
        name,
        specifier: manifest.name,
        version: manifest.version,
        since: firstRelease(dir),
        description: typeof manifest.description === 'string' ? manifest.description : '',
        entries: publicEntries(dir).map((entry: { specifier: string }) => entry.specifier),
        uses: Object.keys(deps).filter((dep) => dep.startsWith(SCOPE)).map((dep) => dep.slice(SCOPE.length)).sort(),
        guides: guideFiles(dir).map(({ slug, file }) => ({
          slug,
          title: splitTitle(readFileSync(file, 'utf8')).title ?? slug,
        })),
        demos: demos.get(name) ?? [],
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** One package's README and guides, rendered, their links and headings addressed as the site shows them. */
export function packageDoc(root: string, name: string): PackageDoc {
  const dir = packageDir(name, root);
  const readme = join(dir, 'README.md');
  // The page's own headings are the package (h2) and, over a guide, the guide's title (h3).
  const body = (file: string, under: 2 | 3, section: (slug: string) => string) =>
    blocksOf(splitTitle(readFileSync(file, 'utf8')).body, under - 1, documentAddresses(root, file, section));
  return {
    readme: existsSync(readme) ? body(readme, 2, (slug) => packageRoute(name, 'overview', '', slug)) : [],
    guides: Object.fromEntries(guideFiles(dir).map(({ slug, file }) => [
      slug,
      body(file, 3, (section) => packageRoute(name, 'guides', slug, section)),
    ])),
  };
}

/** A URL with a scheme (`https:`, `mailto:`) or a host (`//cdn`): it means the same wherever it is shown. */
const ABSOLUTE = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;
const PACKAGE_README = /^README\.md$/;
const PACKAGE_GUIDE = new RegExp(`^${GUIDES_DIR}/([^/]+\\.md)$`);

/** The package a repo path is in, and `within`'s match on the path inside it; undefined where either is missing. */
function packageFile(path: string, within: RegExp): { pkg: string; match: RegExpExecArray } | undefined {
  const at = path.startsWith('packages/') ? workspaceOf(path) : undefined;
  const match = at === undefined ? null : within.exec(path.slice(at.length + 1));
  return at === undefined || !match ? undefined : { pkg: at.slice(at.lastIndexOf('/') + 1), match };
}

/**
 * Where a README's or a guide's links go on the site. The file was written to be read beside its
 * neighbours, so a relative link names a file in the repository: a published package's README is its
 * page, a guide is its guide's page, and any other file is the repository host's page for it. A
 * same-document `#auto` is that heading's section of the page showing the file, whose id
 * `section(slug)` also gives. A site address (`#pkg/…`) and an absolute URL are left alone.
 *
 * @param file the absolute path of the file being rendered
 * @param section the address of the section a heading slug names on the page showing `file`
 */
export function documentAddresses(root: string, file: string, section: (slug: string) => string): DocumentAddresses {
  let blob: string | undefined;
  const repositoryBlob = () => {
    blob ??= blobUrl(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).repository.url, 'main');
    return blob;
  };
  return {
    headingId: section,
    href: (href) => {
      if (ABSOLUTE.test(href)) return href;
      const hashAt = href.indexOf('#');
      const path = hashAt === -1 ? href : href.slice(0, hashAt);
      const fragment = hashAt === -1 ? '' : decodeEscapes(href.slice(hashAt + 1));
      if (path === '') {
        return fragment === PACKAGES_ID || fragment.startsWith(`${PACKAGES_ID}/`) ? href : `#${section(fragment)}`;
      }
      const local = decodeEscapes(path.replace(/\?.*$/, ''));
      const target = local.startsWith('/') ? join(root, local) : resolve(dirname(file), local);
      const rel = relative(root, target).replace(/\\/g, '/');
      if (rel.startsWith('../')) return href;
      const readme = packageFile(rel, PACKAGE_README);
      if (readme && isPublished(root, readme.pkg)) return `#${packageRoute(readme.pkg, 'overview', '', fragment)}`;
      const guide = packageFile(rel, PACKAGE_GUIDE);
      if (guide && isPublished(root, guide.pkg)) return `#${packageRoute(guide.pkg, 'guides', guideSlug(guide.match[1]!), fragment)}`;
      return `${repositoryBlob()}${rel.split('/').map(encodeURIComponent).join('/')}${hashAt === -1 ? '' : href.slice(hashAt)}`;
    },
  };
}

/** A fragment or a path as written before it was percent-encoded; a malformed escape as it stands. */
function decodeEscapes(fragment: string): string {
  try {
    return decodeURIComponent(fragment);
  } catch {
    return fragment;
  }
}

/** True when `packages/<name>` is a workspace the site gives a page: one that is published. */
function isPublished(root: string, name: string): boolean {
  const manifest = join(packageDir(name, root), 'package.json');
  return existsSync(manifest) && JSON.parse(readFileSync(manifest, 'utf8')).private !== true;
}

/** A guide file's address: its name less `.md` and any leading number, which only orders it. */
function guideSlug(file: string): string {
  return file.slice(0, -'.md'.length).replace(/^\d+-/, '');
}

/**
 * A package's guide files in the order they sort. A leading number orders
 * them without being part of the address: `1-recipes.md` is the guide `recipes`.
 */
function guideFiles(packageDir: string): { slug: string; file: string }[] {
  const dir = join(packageDir, GUIDES_DIR);
  if (!existsSync(dir)) return [];
  const guides = readdirSync(dir)
    .filter((file) => file.endsWith('.md'))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((file) => ({ slug: guideSlug(file), file: join(dir, file) }));
  const bySlug = new Map<string, string>();
  for (const { slug, file } of guides) {
    const other = bySlug.get(slug);
    if (other) throw new Error(`${relative(packageDir, other)} and ${relative(packageDir, file)} are both the guide "${slug}"; rename one`);
    bySlug.set(slug, file);
  }
  return guides;
}

/**
 * Which demos exercise which package: a demo belongs to every weasel package
 * its own file, or a file its code panel shows beside it, imports from. A
 * type-only import counts: a demo written against a package's types shows them in use.
 *
 * @returns unscoped package name to repo-relative demo paths
 */
export function demosByPackage(root: string): Map<string, string[]> {
  const dir = resolve(root, DEMOS_DIR);
  const byPackage = new Map<string, string[]>();
  if (!existsSync(dir)) return byPackage;
  for (const file of readdirSync(dir).sort()) {
    if (!file.endsWith('.tsx')) continue;
    const demoPath = `${DEMOS_DIR}/${file}`;
    const imported = new Set<string>();
    for (const tab of tabsFor(root, demoPath)) {
      if (tab.language !== 'tsx' && tab.language !== 'ts') continue;
      for (const specifier of namedSpecifiers(readFileSync(resolve(root, tab.path), 'utf8'), tab.path)) {
        if (specifier.startsWith(SCOPE)) imported.add(packageOf(specifier).slice(SCOPE.length));
      }
    }
    for (const name of imported) byPackage.set(name, [...(byPackage.get(name) ?? []), demoPath]);
  }
  return byPackage;
}
