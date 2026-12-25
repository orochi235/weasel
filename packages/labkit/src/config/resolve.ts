import {
  checkPrefConditions,
  type PrefAuto,
  type PrefGroup,
  type PrefLeaf,
  type PrefSchemaConditionProblem,
  type PrefSection,
  resolvePrefGroupConditions,
} from '@weasel-js/prefs';
import { isDev } from '@weasel-js/react';
import type { Motif } from '@weasel-js/ui/components/MotifFrame';
import { isConfigBranch } from './builder';
import { innerLeaves } from './compound';
import { setOwn } from './path';
import { applyRules, builtinRules, titleCase } from './rules';
import type {
  ConfigEntry,
  ConfigPredicate,
  ConfigRule,
  ConfigSchema,
  ConfigShape,
  DialogSpec,
  LeafPatch,
  LeafRenderer,
  NodeOptions,
  ResolvedConfig,
  SectionSpec,
} from './types';

const optedIn = (auto: PrefAuto | undefined): { auto?: PrefAuto } =>
  auto === undefined ? {} : { auto };

/** The `auto` a leaf's own fields gave it, where an object: a prefs leaf `fromPrefs` carried over. */
const ownAuto = (patch: LeafPatch): PrefAuto | undefined => {
  const { auto } = patch as { auto?: unknown };
  return typeof auto === 'object' && auto !== null ? (auto as PrefAuto) : undefined;
};

/** Drop keys whose value is undefined, so an unset annotation stays a gap the
 *  rule chain can fill rather than a settled `undefined`. */
function defined(annotations: Record<string, unknown>): LeafPatch {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(annotations)) if (v !== undefined) setOwn(out, k, v);
  return out as LeafPatch;
}

/** What the walk collects on the side of the `PrefGroup` tree. */
interface Sink {
  sections: SectionSpec[];
  showIf: Map<string, ConfigPredicate>;
  enableIf: Map<string, ConfigPredicate>;
  renderers: Record<string, LeafRenderer>;
  dialogs: Record<string, DialogSpec>;
  validators: Map<string, NonNullable<NodeOptions['validate']>>;
  motifs: Map<string, Motif>;
  chain: readonly ConfigRule[];
}

/**
 * Resolve a schema into the vocabulary weasel-ui renders, running each leaf
 * through the consumer's rules and then labkit's own.
 *
 * The group mirrors the schema's own nesting: an `f.group` becomes a nested
 * `PrefGroup`, so a leaf's dotted path within the tree is the path its value
 * is written at, and both `ControlPanel` and `PrefsForm` address it
 * identically.
 */
export function resolveConfigSchema<TC>(
  schema: ConfigSchema<TC>,
  rules: readonly ConfigRule[] = [],
  over?: PrefGroup | PrefSection,
): ResolvedConfig {
  const sink: Sink = {
    sections: [],
    showIf: new Map(),
    enableIf: new Map(),
    renderers: {},
    dialogs: {},
    validators: new Map(),
    motifs: new Map(),
    chain: [...rules, ...builtinRules],
  };
  const shape = resolveShape(schema.nodes, '', '', sink);
  // Every test reads from the root, so a reader of the returned tree needs no group to read one against.
  const rooted = resolvePrefGroupConditions(shape);
  const group = schema.admitted?.length ? { ...rooted, admits: schema.admitted } : rooted;
  const said = ({ field, at, problem }: PrefSchemaConditionProblem) =>
    `[labkit] ${field} of "${at}": ${problem}`;
  const drawnOver = over ?? schema.over;
  const problems = checkPrefConditions(group, drawnOver);
  // An enum's options can change under a condition written against them; a test of one it no
  // longer has never matches, and is no reason to take the whole panel down.
  const faults = problems.filter((p) => p.code !== 'option');
  if (faults.length > 0) throw new Error(faults.map(said).join('\n'));
  if (isDev()) for (const p of problems) if (p.code === 'option') console.warn(said(p));
  return {
    group,
    sections: sink.sections,
    showIf: sink.showIf,
    enableIf: sink.enableIf,
    renderers: sink.renderers,
    dialogs: sink.dialogs,
    validators: sink.validators,
    motifs: sink.motifs,
    ...(drawnOver === undefined ? {} : { over: drawnOver }),
  };
}

/** A section while it is still being filled. */
type OpenSection = Omit<SectionSpec, 'paths'> & { paths: string[] };

function resolveShape(shape: ConfigShape, at: string, name: string, sink: Sink): PrefGroup {
  const children: Record<string, PrefLeaf | PrefGroup> = {};
  const sections = new Map<string, OpenSection>();

  for (const [key, entry] of Object.entries(shape)) {
    const path = at === '' ? key : `${at}.${key}`;
    // A config is read and written by dotted path, so a dotted key names a value no path can reach, and an empty
    // key would sit at the path that names the whole config (or its group).
    if (key.includes('.'))
      throw new Error(`[labkit] config key "${path}" contains "."; a key is one path segment`);
    if (key === '')
      throw new Error(
        `[labkit] config key ${at === '' ? '""' : `"" under "${at}"`} is empty; a key is one path segment`,
      );
    setOwn(children, key, resolveEntry(entry, key, path, sink));

    const { section, showIf: predicate, enableIf } = entry.options;
    // An empty label is no section, as `f.prefs` reads a `PrefSection` named ''.
    if (section !== undefined && section.label !== '') {
      let spec = sections.get(section.label);
      if (!spec) {
        spec = { at, label: section.label, paths: [] };
        sections.set(section.label, spec);
        sink.sections.push(spec);
      }
      spec.paths.push(path);
      // One node saying `collapsed` settles the section, so a schema does not
      // have to repeat it on every node under the heading.
      if (section.collapsed !== undefined) {
        spec.collapsed = (spec.collapsed ?? false) || section.collapsed;
      }
      if (section.layout !== undefined && spec.layout === undefined) spec.layout = section.layout;
      if (section.pack !== undefined && spec.pack === undefined) spec.pack = section.pack;
      if (section.className !== undefined && spec.className === undefined)
        spec.className = section.className;
      if (section.motif !== undefined && spec.motif === undefined) spec.motif = section.motif;
    }
    if (predicate) sink.showIf.set(path, predicate);
    if (enableIf) sink.enableIf.set(path, enableIf);
    if (isConfigBranch(entry) && entry.options.motif) sink.motifs.set(path, entry.options.motif);
    if (!isConfigBranch(entry) && entry.options.render)
      setOwn(sink.renderers, path, entry.options.render);
    if (!isConfigBranch(entry) && entry.options.dialog)
      setOwn(sink.dialogs, path, entry.options.dialog);
    if (!isConfigBranch(entry) && entry.options.validate)
      sink.validators.set(path, entry.options.validate);
  }

  return { name, children };
}

function resolveEntry(
  entry: ConfigEntry,
  key: string,
  path: string,
  sink: Sink,
): PrefLeaf | PrefGroup {
  if (isConfigBranch(entry)) {
    const group = resolveShape(
      entry.children,
      path,
      entry.annotations.name ?? titleCase(key),
      sink,
    );
    const { name: _name, ...said } = entry.annotations;
    return {
      ...group,
      ...defined(said),
      ...(entry.options.resettable ? { resettable: true } : {}),
    } as PrefGroup;
  }
  const seed: LeafPatch = defined({
    ...entry.annotations,
    ...(entry.kind === null ? {} : { kind: entry.kind }),
  });
  const patch = applyRules(seed, { key, path, default: entry.default }, sink.chain);
  if (patch.kind === undefined) {
    throw new Error(
      `[labkit] "${path}" is an f.value whose kind cannot be inferred from its default (${String(entry.default)}) — declare it with a typed builder, or f.custom(kind, default) for a value with no row`,
    );
  }
  const { autoResolve, autoQuote, auto } = entry.options;
  return {
    ...patch,
    // Fields, an item and variants answer to the lab's rules as a leaf of the schema does.
    ...innerLeaves(patch, sink.chain, path),
    default: entry.default,
    // Extra keys survive onto the leaf at runtime; `ControlPanel` reads them
    // back with its `extra<T>` helper, the same as `min`, `step` and the rest.
    ...(autoResolve === undefined ? {} : { autoResolve }),
    ...(autoQuote === undefined ? {} : { autoQuote }),
    // A leaf `fromPrefs` carried over keeps the `auto` its schema gave it; one with none never is auto.
    ...optedIn(auto ?? ownAuto(patch)),
  } as PrefLeaf;
}
