import { sanitize } from './ids';
import type { IndexEntry } from './types';

const SUFFIX = ':index';

/** The name an index page goes by in the sidebar and in its trial's title. */
export const INDEX_NAME = 'Index';

/** The id of the index page for the stories whose ids are made from `namespace`: their meta's `id`, else their title.
 *  A colon never survives `sanitize`, so no story id can collide with it. `pageIds` says which a title's is. */
export function indexId(namespace: string): string {
  return `${sanitize(namespace)}${SUFFIX}`;
}

export function isIndexId(id: string): boolean {
  return id.endsWith(SUFFIX);
}

/** A story file's name with its `.stories.tsx`-style suffix removed: `Bar` for `/x/Bar.stories.tsx`. */
function stemOf(file: string): string {
  const name = file.replaceAll('\\', '/').split('/').pop() ?? file;
  return name.replace(/(?:\.(?:story|stories))?\.[^.]+$/i, '');
}

/**
 * The file that speaks for a title several story files share: the one named for the title's last segment, case and separators aside, so
 * `Bar.stories.tsx` over `lab/BarArc.stories.tsx` for `ui/Bar`, else the first. Its meta describes the component.
 */
export function primaryFile(title: string, files: readonly string[]): string | undefined {
  const name = squash(title.split('/').pop() ?? title);
  return files.find((file) => squash(stemOf(file)) === name) ?? files[0];
}

/** `name` without case or separators, which a file name may not hold: `Color Field` and `ColorField` alike. */
const squash = (name: string): string => sanitize(name).replaceAll('-', '');

/** `stories` grouped by title, in the order titles first appear, each title's primary file's stories first. */
export function byComponent<E extends Pick<IndexEntry, 'title' | 'file'>>(stories: readonly E[]): E[] {
  const byTitle = new Map<string, E[]>();
  for (const entry of stories) {
    const group = byTitle.get(entry.title);
    if (group) group.push(entry);
    else byTitle.set(entry.title, [entry]);
  }
  return [...byTitle].flatMap(([title, group]) => {
    const primary = primaryFile(title, [...new Set(group.map((entry) => entry.file))]);
    return [...group.filter((entry) => entry.file === primary), ...group.filter((entry) => entry.file !== primary)];
  });
}

/**
 * The id of each title's index page, in the order titles first appear. It is made as its primary file's story ids are,
 * so two titles share a page only where their stories share an id prefix. Index pages among `entries` are passed over.
 */
export function pageIds(entries: readonly Pick<IndexEntry, 'id' | 'title' | 'metaId' | 'file'>[]): ReadonlyMap<string, string> {
  const ids = new Map<string, string>();
  for (const { title, metaId } of byComponent(entries.filter((e) => !isIndexId(e.id)))) {
    if (!ids.has(title)) ids.set(title, indexId(metaId ?? title));
  }
  return ids;
}

/**
 * One index-page entry per title in `stories`, in the order titles first appear; titles whose stories' ids share a
 * prefix (`labkit/Lab`, `Labkit/Lab`) share the first one's. It routes and runs like a story:
 * its `file` is the title's primary file, its descriptions are that file's, and its tags are those every story
 * of the title carries.
 */
export function indexEntries(stories: readonly IndexEntry[]): IndexEntry[] {
  const ids = pageIds(stories);
  const pages = new Map<string, IndexEntry>();
  for (const entry of byComponent(stories)) {
    const id = ids.get(entry.title) ?? indexId(entry.title);
    const page = pages.get(id);
    if (page) {
      if (page.tags) {
        const common = page.tags.filter((tag) => entry.tags?.includes(tag));
        if (common.length > 0) page.tags = common;
        else delete page.tags;
      }
      continue;
    }
    pages.set(id, {
      id,
      title: entry.title,
      name: INDEX_NAME,
      exportName: '',
      file: entry.file,
      ...(entry.componentDescription === undefined ? {} : { componentDescription: entry.componentDescription }),
      ...(entry.componentName === undefined ? {} : { componentName: entry.componentName }),
      ...(entry.tags === undefined ? {} : { tags: entry.tags }),
    });
  }
  return [...pages.values()];
}
