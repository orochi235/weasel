/**
 * The shape a snapshot must have before anything reads it. A snapshot is JSON from a file or the wire, so it is
 * checked here and refused with a `SnapshotShapeError` naming what is wrong, rather than half read until some
 * field turns out not to be there.
 */
import { NODE_FN_FIELDS } from '../nodeFields/nodeFnFields';
import { SnapshotShapeError } from './snapshotShapeError';
import { isFiniteNumber, isPlainObject } from '@weasel-js/registry';
import { pageLayoutFault, pageMetadataFault } from '../../pages/pages';
import type { NodeClip } from '../nodeTypes';

export { SnapshotShapeError };

/** A snapshot naming a registry key the loading scene has no function under, read without `unknownKeys: 'skip'`. */
export class SnapshotKeyError extends Error {
  override name = 'SnapshotKeyError';

  constructor(
    /** The node that names the key. */
    readonly id: string,
    /** The registry field the key was looked up in, such as `clipFromPose`. */
    readonly field: string,
    readonly key: string,
  ) {
    super(`Scene: unknown ${field} key '${key}'. Register a function with this key in the registry option.`);
  }
}

const SUPPORTED_VERSIONS: readonly unknown[] = [1, 2, 3];

/** Throws a {@link SnapshotShapeError} unless `json` has the shape every reader of a snapshot relies on, in a
 *  version this reader supports. */
export function assertSnapshotShape(json: unknown): void {
  const refuse = (what: string): never => {
    throw new SnapshotShapeError(`Scene: malformed snapshot: ${what}`);
  };
  if (!isPlainObject(json)) refuse('not an object');
  const { systemLayers, nodes, doc, version } = json as Record<string, unknown>;
  if (!SUPPORTED_VERSIONS.includes(version)) refuse(`unsupported version ${String(version)}; versions 1, 2 and 3 are supported`);
  if (!Array.isArray(systemLayers)) refuse('`systemLayers` is not an array');
  if ((systemLayers as unknown[]).length === 0) refuse('`systemLayers` must contain at least one layer');
  eachEntry(systemLayers as unknown[], (layer, i) => {
    const fault = layerShapeFault(layer);
    if (fault) refuse(isPlainObject(layer) && typeof layer.id === 'string' ? `layer "${layer.id}" ${fault}` : `layer ${i} ${fault}`);
  });
  if (!Array.isArray(nodes)) refuse('`nodes` is not an array');
  if (doc !== undefined && !isPlainObject(doc)) refuse('`doc` is not an object');
  // Version 1 reads any kind but `leaf` as a group, or as its classifier says, so only later versions name theirs.
  const kinds = version === 1 ? null : NODE_KINDS;
  eachEntry(nodes as unknown[], (n, i) => {
    const fault = nodeShapeFault(n, kinds);
    if (fault) refuse(isPlainObject(n) && typeof n.id === 'string' ? `node "${n.id}" ${fault}` : `node ${i} ${fault}`);
  });
}

/** `fn` on every index of `list`, a hole included as `undefined`, which `forEach` and `every` skip. */
function eachEntry(list: readonly unknown[], fn: (entry: unknown, i: number) => void): void {
  for (let i = 0; i < list.length; i++) fn(list[i], i);
}

/** Whether every index of `list` passes `test`, a hole included as `undefined`. */
function everyEntry(list: readonly unknown[], test: (entry: unknown) => boolean): boolean {
  for (let i = 0; i < list.length; i++) if (!test(list[i])) return false;
  return true;
}

const NODE_KINDS: readonly string[] = ['mark', 'group'];

const LAYER_KINDS: readonly unknown[] = [undefined, 'system', 'user'];

/** What is wrong with `layer` as a saved layer (`SerializedLayer`), as a phrase after its name, or `null`. */
function layerShapeFault(layer: unknown): string | null {
  if (!isPlainObject(layer) || typeof layer.id !== 'string') return 'has no string `id`';
  if (!LAYER_KINDS.includes(layer.kind)) return `has kind ${JSON.stringify(layer.kind)}; expected system or user`;
  if (layer.name !== undefined && layer.kind !== 'user') return 'has a `name`, which only a user layer can have';
  if (layer.name !== undefined && typeof layer.name !== 'string') return 'has a `name` that is not a string';
  for (const flag of ['visible', 'locked', 'annotation'] as const) {
    if (layer[flag] !== undefined && typeof layer[flag] !== 'boolean') return `has a \`${flag}\` that is not a boolean`;
  }
  const parallax = layer.parallax === undefined ? null : parallaxFault(layer.parallax);
  return parallax === null ? null : `has a \`parallax\` that ${parallax}`;
}

const isXY = (v: unknown): boolean => isPlainObject(v) && isFiniteNumber(v.x) && isFiniteNumber(v.y);

/** What is wrong with `p` as `ParallaxOptions`, or `null`. */
function parallaxFault(p: unknown): string | null {
  if (!isPlainObject(p)) return 'is not an object';
  if (!isFiniteNumber(p.pan) && !isXY(p.pan)) return 'has a `pan` that is neither a number nor an `{ x, y }`';
  if (p.zoom !== undefined && !isFiniteNumber(p.zoom) && !isXY(p.zoom)) return 'has a `zoom` that is neither a number nor an `{ x, y }`';
  if (p.anchor !== undefined && !isXY(p.anchor)) return 'has an `anchor` that is not an `{ x, y }`';
  return null;
}

/** What is wrong with `n` as a saved node, as a phrase after its name, or `null` when every reader of one can read it.
 *  `kinds` are the kinds it may have; `null` takes any. A clipboard item is a saved node too. */
export function nodeShapeFault(n: unknown, kinds: readonly string[] | null = NODE_KINDS): string | null {
  if (!isPlainObject(n)) return 'is not an object';
  if (typeof n.id !== 'string') return 'has no string `id`';
  if (kinds && !kinds.includes(n.kind as string)) return `has kind ${JSON.stringify(n.kind)}; expected ${kinds.join(' or ')}`;
  if (typeof n.layer !== 'string') return 'has no string `layer`';
  // A custom pose type may hold null, and serializeNode writes it as it is.
  if (n.pose === undefined) return 'has no `pose`';
  if (n.parent !== undefined && n.parent !== null && typeof n.parent !== 'string') return 'has a `parent` that is not an id';
  const deps = n.dependsOn;
  if (deps !== undefined && deps !== 'children' && !(Array.isArray(deps) && everyEntry(deps, (d) => typeof d === 'string'))) {
    return "has a `dependsOn` that is neither 'children' nor a list of ids";
  }
  for (const flag of ['pickable', 'hidden', 'locked', 'consumesChildren'] as const) {
    if (n[flag] !== undefined && typeof n[flag] !== 'boolean') return `has a \`${flag}\` that is not a boolean`;
  }
  const runFault = n.pageRun === undefined ? null : pageRunFault(n.pageRun);
  if (runFault !== null) return `has a \`pageRun\` that ${runFault}`;
  for (const [key, faultOf] of STATED_FIELD_FAULTS) {
    const fault = n[key] === undefined ? null : faultOf(n[key]);
    if (fault !== null) return `has a \`${key}\` that ${fault}`;
  }
  for (const { jsonKey } of NODE_FN_FIELDS) {
    if (n[jsonKey] !== undefined && typeof n[jsonKey] !== 'string') return `has a \`${jsonKey}\` that is not a string`;
  }
  return null;
}

/** What is wrong with `run` as `PageRunInfo`: its layout, and whether content may sit outside every page. */
function pageRunFault(run: unknown): string | null {
  if (!isPlainObject(run)) return 'is not an object';
  const { pasteboard, origin: _origin, ...options } = run;
  const layout = pageLayoutFault(options);
  if (layout !== null) return layout;
  return pasteboard === undefined || typeof pasteboard === 'boolean' ? null : 'has a `pasteboard` that is not a boolean';
}

const isOptionalString = (v: unknown): boolean => v === undefined || typeof v === 'string';
const CLIPS: readonly unknown[] = ['outline'] satisfies NodeClip[];

/** What is wrong with `page` as `PageInfo`, or `null`. */
function pageFault(page: unknown): string | null {
  if (!isPlainObject(page)) return 'is not an object';
  if (!isOptionalString(page.id)) return 'has an `id` that is not a string';
  const metadata = pageMetadataFault(page);
  return metadata === null ? null : `has ${metadata}`;
}

/** Whether `v` is a `UnitEntry`: a finite factor, or a `{ factor, offset }` of finite numbers. */
const isUnitEntry = (v: unknown): boolean =>
  isFiniteNumber(v) || (isPlainObject(v) && isFiniteNumber(v.factor) && (v.offset === undefined || isFiniteNumber(v.offset)));

/** What is wrong with `units` as a `UnitScope`, or `null`. */
function unitsFault(units: unknown): string | null {
  if (!isPlainObject(units)) return 'is not an object';
  const { system } = units;
  if (!isPlainObject(system) || typeof system.base !== 'string' || !isPlainObject(system.units)) {
    return 'has a `system` that is not a `{ base, units }`';
  }
  if (!Object.values(system.units).every(isUnitEntry)) return 'has a unit whose conversion is not a finite scale';
  if (units.scale !== undefined && !isUnitEntry(units.scale)) return 'has a `scale` that is not a finite scale';
  if (units.drawnAt !== undefined && !isFiniteNumber(units.drawnAt)) return 'has a `drawnAt` that is not a finite number';
  return null;
}

/** What is wrong with `lod` as a `NodeLod`, or `null`. */
function lodFault(lod: unknown): string | null {
  // An infinite threshold is a rung never reached, which the scene keeps and draws as such.
  const isRung = (r: unknown): boolean =>
    isPlainObject(r) && typeof r.as === 'string' && typeof r.fromPx === 'number' && !Number.isNaN(r.fromPx);
  return Array.isArray(lod) && everyEntry(lod, isRung) ? null : 'is not a list of `{ as, fromPx }`';
}

/** The stated fields besides `pageRun` a reader takes as they are, each with what is wrong with a value of it. */
const STATED_FIELD_FAULTS: readonly (readonly ['page' | 'clip' | 'units' | 'lod', (v: unknown) => string | null])[] = [
  ['page', pageFault],
  ['clip', (clip) => (CLIPS.includes(clip) ? null : `is not ${CLIPS.map((c) => `'${String(c)}'`).join(' or ')}`)],
  ['units', unitsFault],
  ['lod', lodFault],
];
