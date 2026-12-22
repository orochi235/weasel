import type { Instrument } from '@weasel-js/labkit';
import { isPlainObject } from '@weasel-js/core';
import {
  type ConfigAsker,
  type ConfigEntry,
  type ConfigNode,
  type ConfigSchema,
  type ConfigShape,
  configValueAt,
  hasConfigPath,
  isConfigBranch,
  isConfigNodeShown,
  type ResolvedConfig,
  resolveAutoConfig,
  resolveConfigSchema,
} from '@weasel-js/labkit/config';
import type { IndexEntry } from '../../story/types';
import { type Libraries, TITLE_LIBRARIES } from '../../story/library';
import { isForgePath } from '../globals';

/** One prop of the story, as the dossier prints it. */
export interface DossierArg {
  /** Dotted path within the schema — what the value is written at. */
  path: string;
  /** The author's `argTypes` name, else the path's last segment. */
  label: string;
  /** The control kind labkit resolved, or null while rules have not run. */
  kind: string | null;
  default: unknown;
  /** The focused trial's value as the story receives it, an unpinned one resolved: `default` where its config holds
   *  none, `undefined` where it was cleared. */
  value: unknown;
  description?: string;
}

/** Everything Get Info prints about one story. */
export interface Dossier {
  id: string;
  title: string;
  name: string;
  exportName: string;
  file: string;
  /** Which package the story file lives in. */
  library: string;
  componentName?: string;
  description?: string;
  componentDescription?: string;
  args: DossierArg[];
  /** The story's frame has not reported its schema yet, so an empty `args`
   *  means "not loaded" rather than "takes none". */
  argsPending: boolean;
}

/** Every leaf of `shape` the trial's controls show at `config`, depth first, carrying its dotted path. */
function leaves(shape: ConfigShape, shown: (entry: ConfigEntry, path: string) => boolean, prefix = ''): { path: string; node: ConfigNode }[] {
  const out: { path: string; node: ConfigNode }[] = [];
  for (const [key, entry] of Object.entries(shape)) {
    if (prefix === '' && isForgePath(key)) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (!shown(entry, path)) continue;
    if (isConfigBranch(entry)) out.push(...leaves(entry.children, shown, path));
    else if (!entry.annotations.hidden) out.push({ path, node: entry });
  }
  return out;
}

/** Whether the trial's controls draw an entry of `schema` at `config`, by its own `showIf`. */
function shownAt(schema: ConfigSchema<unknown>, group: ResolvedConfig['group'], config: unknown, asker: ConfigAsker | undefined): (entry: ConfigEntry, path: string) => boolean {
  const record = isPlainObject(config) ? config : {};
  return (entry, path) => isConfigNodeShown(entry, record, group, schema.over, path, asker);
}

/**
 * The dossier for one story. A pure function of the records the shell already
 * holds: the index entry, the instrument built from the story's `ready`
 * message, and the focused trial's config. An instrument exists before its
 * frame reports anything, and its schema is empty until then — so `ready`
 * decides whether an empty `args` reads as pending or as none.
 */
export function storyDossier(input: {
  entry: IndexEntry;
  libraries?: Libraries;
  instrument?: Instrument<unknown, unknown> | undefined;
  config?: unknown;
  /** The trial asked about, whose own answers decide which args show. */
  trialId?: string | undefined;
  /** The trial's unpinned paths, which the story receives resolved rather than as `config` holds them. */
  auto?: readonly string[] | undefined;
  ready?: boolean;
}): Dossier {
  const { entry, libraries = TITLE_LIBRARIES, instrument, config: stored, trialId, auto = [], ready = true } = input;
  const schema = ready ? instrument?.config : undefined;
  const resolved = schema && resolveConfigSchema(schema, [], schema.over);
  const asker = trialId === undefined ? undefined : { trialId };
  const config = resolved && auto.length > 0 ? resolveAutoConfig(asker ? { ...resolved, asker } : resolved, stored, new Set(auto)) : stored;
  const args = schema && resolved
    ? leaves(schema.nodes, shownAt(schema, resolved.group, stored, asker)).map(({ path, node }): DossierArg => {
        return {
          path,
          label: node.annotations.name ?? path.split('.').pop() ?? path,
          kind: node.kind,
          default: node.default,
          value: hasConfigPath(config, path) ? configValueAt(config, path) : node.default,
          ...(node.annotations.description === undefined
            ? {}
            : { description: node.annotations.description }),
        };
      })
    : [];
  return {
    id: entry.id,
    title: entry.title,
    name: entry.name,
    exportName: entry.exportName,
    file: entry.file,
    library: libraries.of(entry),
    ...(entry.componentName === undefined ? {} : { componentName: entry.componentName }),
    ...(entry.description === undefined ? {} : { description: entry.description }),
    ...(entry.componentDescription === undefined
      ? {}
      : { componentDescription: entry.componentDescription }),
    args,
    argsPending: !schema,
  };
}
