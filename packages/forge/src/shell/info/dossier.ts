import type { Instrument } from '@weasel-js/labkit';
import { isPlainObject } from '@weasel-js/registry';
import {
  type ConfigNode,
  type ConfigShape,
  configValueAt,
  hasConfigPath,
  isConfigBranch,
  isRowVisible,
  type ResolvedConfig,
  resolveAutoConfig,
  resolveConfigSchema,
} from '@weasel-js/labkit/config';
import { isPrefLeaf, type PrefGroup, type PrefLeaf, prefHoldsValue } from '@weasel-js/prefs-schema';
import type { IndexEntry } from '../../story/types';
import { type Libraries, TITLE_LIBRARIES } from '../../story/library';
import { choiceOfMeta, choiceValue } from '../../csf/choiceArgs';
import { unmarked } from '../../csf/portSafe';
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

/** The author's node at `path` in `shape`, for what only it carries: its annotation name and description. */
function authoredAt(shape: ConfigShape, path: string): ConfigNode | undefined {
  let at: ConfigShape = shape;
  const steps = path.split('.');
  for (const [i, step] of steps.entries()) {
    const entry = Object.hasOwn(at, step) ? at[step] : undefined;
    if (!entry) return undefined;
    if (!isConfigBranch(entry)) return i === steps.length - 1 ? entry : undefined;
    at = entry.children;
  }
  return undefined;
}

/**
 * Every leaf of the resolved schema the trial's controls draw, depth first with its dotted path: asked of each group
 * and leaf as the panel asks it, against the values in effect, so conditions, alias targets and static `hidden`
 * answer as they do there. Forge's own keys at the top level are not the story's.
 */
function shownLeaves(group: PrefGroup, shown: (path: string) => boolean, prefix = ''): { path: string; leaf: PrefLeaf }[] {
  const out: { path: string; leaf: PrefLeaf }[] = [];
  for (const [key, child] of Object.entries(group.children)) {
    if (prefix === '' && isForgePath(key)) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (!shown(path)) continue;
    if (isPrefLeaf(child)) out.push({ path, leaf: child });
    else out.push(...shownLeaves(child, shown, path));
  }
  return out;
}

/** Whether an unpinned path reads as its resolved value rather than as stored: its leaf opted into auto. */
const effectivelyAuto = (leaf: PrefLeaf, path: string, auto: ReadonlySet<string>): boolean =>
  auto.has(path) && typeof leaf.auto === 'object' && leaf.auto !== null && prefHoldsValue(leaf);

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
  const asker = trialId === undefined ? undefined : { trialId };
  const bare = schema && resolveConfigSchema(schema, [], schema.over);
  const resolved: ResolvedConfig | undefined = bare && (asker ? { ...bare, asker } : bare);
  const autoPaths = new Set(auto);
  // The config the trial's controls read and its frame's answers are keyed by: unpinned paths resolved.
  const config = resolved && autoPaths.size > 0 ? resolveAutoConfig(resolved, stored, autoPaths) : stored;
  const values = isPlainObject(config) ? config : {};
  const args = schema && resolved
    ? shownLeaves(resolved.group, (path) => isRowVisible(resolved, path, values, false, resolved.over)).map(
        ({ path, leaf }): DossierArg => {
          const authored = authoredAt(schema.nodes, path);
          const description = authored?.annotations.description;
          // A CSF choice is stored as its option's label; the story receives the option itself.
          const choice = choiceOfMeta(leaf.meta ?? authored?.annotations.meta);
          const received = (value: unknown) => unmarked(choiceValue(choice, value));
          return {
            path,
            label: authored?.annotations.name ?? path.split('.').pop() ?? path,
            kind: leaf.kind,
            default: received(leaf.default),
            // An effectively auto path the resolution left empty is one the story receives as undefined.
            value: received(
              hasConfigPath(config, path)
                ? configValueAt(config, path)
                : effectivelyAuto(leaf, path, autoPaths)
                  ? undefined
                  : leaf.default,
            ),
            ...(description === undefined ? {} : { description }),
          };
        },
      )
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
