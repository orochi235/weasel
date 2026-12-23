import { API_EXPORT, type ApiTable } from './api';
import { byComponent, isIndexId, pageIds } from './indexPages';
import { type Libraries, TITLE_LIBRARIES } from './library';
import { indexRenderOf, loadStories, type StoryLoader } from './load';
import { taggedIds } from './tags';
import type { IndexRender, LoadedStory } from './types';

/** A component's index page as it loads: its stories in index order, and the page's own render. */
export interface IndexBundle {
  title: string;
  /** The package the component ships in. */
  library: string;
  description?: string;
  /** The tags every story of the component carries. */
  tags?: readonly string[];
  /** The ids of the stories tagged `gallery`. */
  galleries: readonly string[];
  /** The ids of the stories tagged `lab`. */
  labs: readonly string[];
  stories: readonly LoadedStory[];
  descriptions: Readonly<Record<string, string>>;
  render: IndexRender | null;
  /** The component's API, from its primary file: null where forge found no component, absent where it read none. */
  api?: ApiTable | null;
  /** The index page id of each title in the index, which the page's links to other components go by. */
  pages: ReadonlyMap<string, string>;
}

/** What a document has loaded for an entry: one story, or a component's index page. */
export type Loaded = { kind: 'story'; story: LoadedStory } | { kind: 'index'; bundle: IndexBundle };

/** One story as an index page's loader finds it. */
export interface BundleEntry {
  id: string;
  title: string;
  metaId?: string;
  file: string;
  exportName: string;
  description?: string;
  componentDescription?: string;
  tags?: readonly string[];
}

/** Where `loadIndexBundle` reads a component's stories from. */
export interface IndexBundleSource {
  index: readonly BundleEntry[];
  /** The module of a story file; called once per file the component's stories live in. */
  importOf: (file: string) => Promise<Record<string, unknown>>;
  load?: StoryLoader | undefined;
  parameters?: Record<string, unknown> | undefined;
  prepare?: ((story: LoadedStory) => void | Promise<void>) | undefined;
  libraries?: Libraries | undefined;
}

const commonTags = (entries: readonly BundleEntry[]): string[] | undefined => {
  const [first, ...rest] = entries;
  const common = (first?.tags ?? []).filter((tag) => rest.every((e) => e.tags?.includes(tag)));
  return common.length > 0 ? common : undefined;
};

/** A story module's API export: null as the plugin wrote it, undefined when it wrote none. */
function apiOf(mod: Record<string, unknown> | undefined): ApiTable | null | undefined {
  const api = mod?.[API_EXPORT];
  if (api === null) return null;
  return typeof api === 'object' && Array.isArray((api as ApiTable).props) ? (api as ApiTable) : undefined;
}

/**
 * The index page `id` names, loaded from every file its component's stories live in. Its description and library are
 * its primary file's, and its render that file's or else another's of the same title. Each file's stories load under that file's own title, as they do opened alone. Rejects when no story of `index` belongs to the component, or none of its
 * stories' exports loads; an entry whose export is missing is left out of the page.
 */
export async function loadIndexBundle(id: string, source: IndexBundleSource): Promise<IndexBundle> {
  const { importOf, load = loadStories, parameters, prepare, libraries = TITLE_LIBRARIES } = source;
  const pages = pageIds(source.index);
  const entries = source.index.filter((e) => !isIndexId(e.id) && pages.get(e.title) === id);
  const primary = byComponent(entries)[0];
  if (!primary) throw new Error(`No component with index "${id}"`);
  const { title } = primary;
  // The primary file first, so its `index` render wins over another file's.
  const files = [...new Set([primary.file, ...entries.map((e) => e.file)])];
  const mods = await Promise.all(files.map(importOf));
  const entryOf = (file: string) => entries.find((e) => e.file === file);
  const byFile = new Map(files.map((file, i) => [file, load(mods[i] ?? {}, entryOf(file)?.title ?? title, parameters, entryOf(file)?.metaId)]));
  const storyOf = (e: BundleEntry) => byFile.get(e.file)?.find((s) => s.exportName === e.exportName);
  // An entry whose export did not load is left out of everything the page lists, not only its stories.
  const shown = entries.filter((e) => storyOf(e) !== undefined);
  if (shown.length === 0) throw new Error(`${primary.file} has no story export "${primary.exportName}"`);
  const stories = shown.flatMap((e) => storyOf(e) ?? []);
  for (const story of stories) await prepare?.(story);
  // A file of another title sharing the page id is not this component's to be drawn by.
  const own = mods.filter((_, i) => entryOf(files[i]!)?.title === title);
  const tags = commonTags(shown);
  const api = apiOf(mods[files.indexOf(primary.file)]);
  return {
    title,
    library: libraries.of(primary),
    ...(primary.componentDescription === undefined ? {} : { description: primary.componentDescription }),
    ...(tags === undefined ? {} : { tags }),
    ...taggedIds(shown),
    stories,
    descriptions: Object.fromEntries(shown.flatMap((e) => (e.description ? [[e.id, e.description]] : []))),
    render: own.map(indexRenderOf).find((render) => render !== null) ?? null,
    ...(api === undefined ? {} : { api }),
    pages,
  };
}
