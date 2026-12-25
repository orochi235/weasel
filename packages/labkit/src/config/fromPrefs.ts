import {
  isPrefLeaf,
  type PrefGroup,
  type PrefLeaf,
  type PrefObject,
  type PrefSection,
} from '@weasel-js/prefs';
import { withBothContexts } from './actionContext';
import {
  type Conditions,
  isGroupLeaf,
  NONE,
  type Owner,
  rootConditions,
  seated,
  sectionLeaves,
} from './fromPrefsConditions';
import { copyTree, ownAt, setOwn, withConfigValueAt } from './path';
import { hasStoredDefault } from './storedDefault';
import type {
  Annotations,
  BranchAnnotations,
  BranchOptions,
  ConfigBranch,
  ConfigEntry,
  ConfigNode,
  ConfigSchema,
  ConfigShape,
  NodeOptions,
  SectionOption,
} from './types';

type OpenShape = Record<string, ConfigEntry>;

/** The options `prefsFromConfig` put on a node beside its prefs fields, and those fields without them. */
function optionsOn(node: Record<string, unknown>): [Record<string, unknown>, NodeOptions] {
  const { render, dialog, showWhen, enableWhen, validate, autoResolve, autoQuote, ...rest } = node;
  const options: Record<string, unknown> = {
    render,
    dialog,
    showIf: showWhen,
    enableIf: enableWhen,
    validate,
    autoResolve,
    autoQuote,
  };
  for (const k of Object.keys(options)) if (options[k] === undefined) delete options[k];
  return [rest, options as NodeOptions];
}

function nodeOf(leaf: PrefLeaf, given: NodeOptions): ConfigNode {
  const [fields, own] = optionsOn(leaf as unknown as Record<string, unknown>);
  const { kind, default: def, ...annotations } = fields as PrefLeaf & Record<string, unknown>;
  // A prefs `run` is told the surface's reader and writer; a lab tells it its config and writer, from which those are made.
  if (kind === 'action' && typeof annotations.run === 'function')
    annotations.run = withBothContexts(annotations.run as (ctx: never) => void, []);
  return {
    kind,
    default: def,
    annotations: annotations as Annotations,
    options: { ...given, ...own },
  };
}

/** What `prefsFromConfig` marks a group's `object` leaf with: the branch fields a leaf has none for. */
interface GroupLook {
  as?: BranchAnnotations['as'];
  overflow?: BranchAnnotations['overflow'];
  lead?: BranchAnnotations['lead'];
  resettable?: boolean;
  motif?: BranchOptions['motif'];
}

const lookOf = (leaf: PrefLeaf): GroupLook | undefined =>
  isGroupLeaf(leaf) ? ((leaf as { group?: unknown }).group as GroupLook) : undefined;

/** A section's heading, with what `prefsFromConfig` kept of it beside its prefs fields. */
function sectionOption(section: PrefSection): SectionOption {
  const { collapsed, layout, pack, className, frame } = section as PrefSection &
    Omit<SectionOption, 'label' | 'motif'> & { frame?: SectionOption['motif'] };
  const out: Record<string, unknown> = {
    label: section.name,
    collapsed,
    layout,
    pack,
    className,
    motif: frame,
  };
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out as unknown as SectionOption;
}

const isBranch = (entry: ConfigEntry): entry is ConfigBranch => 'children' in entry;

/** The branches `place` made for a segment of a path, which no group of the schema named. */
const unnamed = new WeakSet<ConfigBranch>();

/** Puts `node` at `path` in `root`, each segment before its last a branch no group of the schema named. Two branches
 *  meeting at one path merge, all the way down, the named one keeping its heading; any other meeting of two entries
 *  throws. */
function place(root: OpenShape, path: string, node: ConfigEntry): void {
  const segments = path.split('.');
  const last = segments.pop() ?? path;
  const clash = (): never => {
    throw new Error(`[labkit] configFromPrefs: two members of the schema both sit at \`${path}\``);
  };
  const into = (shape: OpenShape, key: string, entry: ConfigEntry): void => {
    const held = ownAt(shape, key) as ConfigEntry | undefined;
    if (held === undefined) {
      setOwn(shape, key, entry);
      return;
    }
    if (!isBranch(held) || !isBranch(entry)) clash();
    const [keep, from] = unnamed.has(entry as ConfigBranch)
      ? [held as ConfigBranch, entry as ConfigBranch]
      : [entry as ConfigBranch, held as ConfigBranch];
    for (const [k, child] of Object.entries(from.children as OpenShape))
      into(keep.children as OpenShape, k, child);
    setOwn(shape, key, keep);
  };
  let shape = root;
  for (const segment of segments) {
    let branch = ownAt(shape, segment) as ConfigEntry | undefined;
    if (branch === undefined) {
      branch = { children: {}, annotations: { name: '' }, options: {} };
      unnamed.add(branch as ConfigBranch);
      setOwn(shape, segment, branch);
    } else if (!isBranch(branch)) clash();
    shape = (branch as ConfigBranch).children as OpenShape;
  }
  into(shape, last, node);
}

/** A group's `object` leaf as the branch it was, its children at `path` below it. */
function branchOf(
  leaf: PrefObject,
  look: GroupLook,
  given: NodeOptions,
  path: string,
  leaves: Array<[string, PrefLeaf]>,
): ConfigBranch {
  const [fields, own] = optionsOn(leaf as unknown as Record<string, unknown>);
  const { name, description, icon, showIf, enableIf } = fields as unknown as PrefObject;
  const annotations: Record<string, unknown> = {
    name,
    description: description || undefined,
    icon,
    showIf,
    enableIf,
    as: look.as,
    overflow: look.overflow,
    lead: look.lead,
  };
  for (const k of Object.keys(annotations)) if (annotations[k] === undefined) delete annotations[k];
  const options: BranchOptions = { ...given, ...own };
  if (look.resettable) options.resettable = true;
  if (look.motif !== undefined) options.motif = look.motif;
  return { children: shapeOf(leaf.children, path, leaves, path), annotations, options };
}

/** `members` as a config shape, each key under `at`: whole dotted paths at the top, a key relative to its group's
 *  `object` leaf below it. Each leaf holding a value goes in `leaves` at its path. `group` is the group the members
 *  are declared in, and `root` the conditions of the schema holding them, where they are its members. */
function shapeOf(
  members: PrefSection['members'],
  at: string,
  leaves: Array<[string, PrefLeaf]>,
  group: string,
  root: { own: Owner; within: Conditions } = { own: {}, within: NONE },
): OpenShape {
  const shape: OpenShape = {};
  const add = (key: string, leaf: PrefLeaf, options: NodeOptions): void => {
    const path = at === '' ? key : `${at}.${key}`;
    const look = lookOf(leaf);
    if (look) {
      place(shape, key, branchOf(leaf as PrefObject, look, options, path, leaves));
      return;
    }
    place(shape, key, nodeOf(leaf, options));
    leaves.push([path, leaf]);
  };
  for (const [key, child] of Object.entries(members)) {
    if (isPrefLeaf(child)) {
      add(key, seated(child, at === '' ? key : `${at}.${key}`, root.own, NONE, group), {});
      continue;
    }
    const options: NodeOptions = child.name === '' ? {} : { section: sectionOption(child) };
    for (const [k, leaf] of sectionLeaves(child, at, root.within, group)) add(k, leaf, options);
  }
  return shape;
}

/**
 * A property schema as an instrument's `config`: each leaf at the dotted path
 * its key names, which is where the config holds its value, and each named
 * section of the schema's top level a heading over the leaves in it. A
 * section nested in another heads nothing of its own, and one whose leaves
 * sit under different paths heads each run of them where it sits.
 * A section's `showIf` and `enableIf`, at any depth and the schema's own
 * included, land on each leaf in it, as a `PrefsForm` judges them, so the
 * panel hides and disables those rows.
 *
 * The leaves keep everything they say, so a panel draws and writes them as a
 * `PrefsForm` would: a value in its stored unit, an option through its
 * `encoding`, an `object` leaf whole. `defaults()` holds every leaf's default
 * but an encoded one's, which it leaves absent.
 *
 * It reads back what `prefsFromConfig` writes: an `object` leaf marked
 * `group` is that group, its children keyed below it, and what that wrote
 * beside a node's or a section's prefs fields is its options again, and an
 * `admits` on `given` the selectors the schema admits. It does not carry the
 * schema a config was drawn over, which a lab supplies: pass it as `options.over`,
 * as to `f.schema`, to read back a schema whose conditions read that one.
 */
export function configFromPrefs(
  given: PrefSection,
  options: { over?: PrefGroup | PrefSection } = {},
): ConfigSchema<Record<string, unknown>> {
  const leaves: Array<[string, PrefLeaf]> = [];
  const nodes = shapeOf(given.members, '', leaves, '', rootConditions(given));
  const { admits } = given as PrefSection & { admits?: readonly string[] };
  return {
    nodes: nodes as ConfigShape,
    ...(options.over === undefined ? {} : { over: options.over }),
    ...(admits?.length ? { admitted: admits } : {}),
    defaults: () =>
      leaves.reduce<Record<string, unknown>>(
        (config, [path, leaf]) =>
          hasStoredDefault(leaf) ? withConfigValueAt(config, path, copyTree(leaf.default)) : config,
        {},
      ),
  };
}
