import { API_EXPORT, type ApiTable } from './api';
import { storyNameFromExport } from './ids';
import { byComponent, isIndexId, pageIds } from './indexPages';
import { type Libraries, TITLE_LIBRARIES } from './library';
import { indexRenderOf, loadStories, type StoryLoader } from './load';
import { prepareStory, type StoryOutcome, toError } from './prepareStory';
import { taggedIds } from './tags';
import type { IndexRender, LoadedStory } from './types';

/** A story of the component that could not load, and why. */
export interface IndexFailure {
  id: string;
  name: string;
  error: Error;
  /** How many of the page's `stories` come ahead of it. */
  before: number;
}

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
  /** The stories that could not load, in index order. */
  failures: readonly IndexFailure[];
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
  /** The story's own name; absent, its export's stands in. */
  name?: string;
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
function apiOf(mod: Record<string, unknown>): ApiTable | null | undefined {
  const api = mod[API_EXPORT];
  if (api === null) return null;
  return typeof api === 'object' && Array.isArray((api as ApiTable).props) ? (api as ApiTable) : undefined;
}

/** One story file as an index page reads it: its module and stories, or why it has neither. */
type FileOutcome = { mod: Record<string, unknown>; stories: readonly LoadedStory[] } | { fault: Error };

async function loadFile(entry: BundleEntry, { importOf, load = loadStories, parameters }: IndexBundleSource): Promise<FileOutcome> {
  try {
    const mod = await importOf(entry.file);
    return { mod, stories: load(mod, entry.title, parameters, entry.metaId) };
  } catch (error) {
    return { fault: toError(error) };
  }
}

/** Every entry whose story loaded or failed to, in order. An entry whose module lacks its export is left out. */
async function outcomesOf(
  entries: readonly BundleEntry[],
  files: ReadonlyMap<string, FileOutcome>,
  prepare: IndexBundleSource['prepare'],
): Promise<{ entry: BundleEntry; outcome: StoryOutcome }[]> {
  const found = await Promise.all(
    entries.map(async (entry) => {
      const file = files.get(entry.file);
      if (!file) return [];
      if ('fault' in file) return [{ entry, outcome: file }];
      const story = file.stories.find((s) => s.exportName === entry.exportName);
      return story ? [{ entry, outcome: await prepareStory(story, prepare) }] : [];
    }),
  );
  return found.flat();
}

/** The stories among `outcomes`, and the failures, each placed among them. */
function placed(outcomes: readonly { entry: BundleEntry; outcome: StoryOutcome }[]): Pick<IndexBundle, 'stories' | 'failures'> {
  const stories: LoadedStory[] = [];
  const failures: IndexFailure[] = [];
  for (const { entry, outcome } of outcomes) {
    if ('story' in outcome) stories.push(outcome.story);
    else failures.push({ id: entry.id, name: entry.name ?? storyNameFromExport(entry.exportName), error: outcome.fault, before: stories.length });
  }
  return { stories, failures };
}

/** The page's own render: the primary file's, else another's of the same title. None while the primary file fails, as
 *  what it would have drawn is not known. */
function renderOf(entries: readonly BundleEntry[], primary: BundleEntry, files: ReadonlyMap<string, FileOutcome>): IndexRender | null {
  const first = files.get(primary.file);
  if (!first || 'fault' in first) return null;
  // A file of another title sharing the page id is not this component's to be drawn by.
  const own = entries.filter((e) => e.title === primary.title).flatMap((e) => files.get(e.file) ?? []);
  for (const file of [first, ...own]) {
    const render = 'mod' in file ? indexRenderOf(file.mod) : null;
    if (render) return render;
  }
  return null;
}

/**
 * The index page `id` names, loaded from every file its component's stories live in. Its description and library are
 * its primary file's. Each file's stories load under that file's own title, as they do opened alone. A file or a story
 * that fails is among the bundle's `failures`, and an entry whose export is missing is left out. Rejects when no story
 * of `index` belongs to the component, or none loads, with what stopped the first.
 */
export async function loadIndexBundle(id: string, source: IndexBundleSource): Promise<IndexBundle> {
  const { libraries = TITLE_LIBRARIES } = source;
  const pages = pageIds(source.index);
  const entries = source.index.filter((e) => !isIndexId(e.id) && pages.get(e.title) === id);
  const primary = byComponent(entries)[0];
  if (!primary) throw new Error(`No component with index "${id}"`);
  const entryOf = new Map(entries.map((e) => [e.file, e]));
  const files = new Map(await Promise.all([...entryOf].map(async ([file, e]) => [file, await loadFile(e, source)] as const)));
  const outcomes = await outcomesOf(entries, files, source.prepare);
  const { stories, failures } = placed(outcomes);
  if (stories.length === 0) {
    throw (failures.find((f) => f.id === primary.id) ?? failures[0])?.error
      ?? new Error(`${primary.file} has no story export "${primary.exportName}"`);
  }
  const listed = outcomes.map(({ entry }) => entry);
  const tags = commonTags(listed);
  const first = files.get(primary.file);
  const api = first && 'mod' in first ? apiOf(first.mod) : undefined;
  return {
    title: primary.title,
    library: libraries.of(primary),
    ...(primary.componentDescription === undefined ? {} : { description: primary.componentDescription }),
    ...(tags === undefined ? {} : { tags }),
    ...taggedIds(listed),
    stories,
    failures,
    descriptions: Object.fromEntries(listed.flatMap((e) => (e.description ? [[e.id, e.description]] : []))),
    render: renderOf(entries, primary, files),
    ...(api === undefined ? {} : { api }),
    pages,
  };
}
