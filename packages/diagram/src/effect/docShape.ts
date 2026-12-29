/**
 * Reads an effect document from a file or storage, reporting the path to the first invalid field before layout.
 */
import { getOwn } from '@weasel-js/registry';
import type { EffectDoc } from './types';

type Raw = Record<string, unknown>;
type Check = (v: unknown, path: string) => void;

/** Why a value is not an {@link EffectDoc}: `path` names the field. */
export class EffectDocShapeError extends Error {
  constructor(readonly path: string, problem: string) {
    super(`Not an effect document: ${path} ${problem}`);
    this.name = 'EffectDocShapeError';
  }
}

const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

function fail(path: string, problem: string): never {
  throw new EffectDocShapeError(path, problem);
}

const object = (v: unknown, path: string): Raw => (isRaw(v) ? v : fail(path, 'is not an object'));
const string: Check = (v, path) => { if (typeof v !== 'string') fail(path, 'is not a string'); };
const number: Check = (v, path) => { if (typeof v !== 'number') fail(path, 'is not a number'); };
const finite: Check = (v, path) => {
  number(v, path);
  if (!Number.isFinite(v)) fail(path, 'is not finite');
};
const size: Check = (v, path) => {
  finite(v, path);
  if ((v as number) < 0) fail(path, 'is not a size of 0 or more');
};
const boolean: Check = (v, path) => { if (typeof v !== 'boolean') fail(path, 'is not true or false'); };

const optional = (check: Check): Check => (v, path) => { if (v !== undefined) check(v, path); };
const listOf = (check: Check): Check => (v, path) => {
  if (!Array.isArray(v)) fail(path, 'is not a list');
  v.forEach((item, i) => { check(item, `${path}[${i}]`); });
};
const recordOf = (check: Check): Check => (v, path) => {
  for (const [key, item] of Object.entries(object(v, path))) check(item, `${path}.${key}`);
};
const fields = (shape: Readonly<Record<string, Check>>): Check => (v, path) => {
  const raw = object(v, path);
  for (const [key, check] of Object.entries(shape)) check(getOwn(raw, key), `${path}.${key}`);
};

const vec2 = fields({ x: finite, y: finite });
const box = fields({ x: finite, y: finite, width: size, height: size });
const endpoint = fields({ stage: string, port: string });
const port = fields({ id: string, label: optional(string), type: string });
/** `many` is read on inputs only. An output carrying it, as a document saved before the type refused it may, still
 *  loads: `fields` passes keys it does not name. */
const inputPort = fields({ id: string, label: optional(string), type: string, many: optional(boolean) });

const control: Check = (v, path) => {
  const raw = object(v, path);
  switch (raw.kind) {
    case 'number':
      return fields({ value: number, min: optional(number), max: optional(number), step: optional(number), unit: optional(string) })(raw, path);
    case 'enum':
      return fields({ value: string, options: listOf(fields({ value: string, label: optional(string) })) })(raw, path);
    case 'boolean':
      return boolean(raw.value, `${path}.value`);
    case 'string':
      return string(raw.value, `${path}.value`);
    default:
      return fail(`${path}.kind`, 'is not number, enum, boolean or string');
  }
};

const stage = fields({
  id: string,
  title: string,
  kind: optional(string),
  type: optional(string),
  inputs: optional(listOf(inputPort)),
  outputs: optional(listOf(port)),
  params: optional(listOf(fields({ id: optional(string), label: string, value: string, control: optional(control) }))),
  split: optional(fields({ input: string, at: listOf(number) })),
  bypassed: optional(boolean),
  data: optional(recordOf(() => {})),
});

const pipeline = fields({
  stages: listOf(stage),
  wires: listOf(fields({ id: optional(string), from: endpoint, to: endpoint, label: optional(string) })),
  clusters: optional(listOf(fields({ id: string, label: optional(string), members: listOf(string) }))),
  types: optional(recordOf(fields({ control: optional(boolean) }))),
});

const labelAt: Check = (v, path) => {
  if (v === 'start' || v === 'mid' || v === 'end') return;
  if (typeof v === 'number') return finite(v, path);
  fields({ near: vec2, laidOut: optional((m, at) => { if (m !== true) fail(at, 'is not true'); }) })(v, path);
};

const LABEL_RUN = optional((v, path) => { if (v !== 'last') fail(path, 'is not last'); });

/** A `DiagramLabel`'s fields but `draggedFrom`, which holds these. */
const LABEL_FIELDS: Readonly<Record<string, Check>> = {
  at: labelAt,
  offset: optional(finite),
  inset: optional(finite),
  run: LABEL_RUN,
  inherited: optional((v, path) => { if (v !== true) fail(path, 'is not true'); }),
  placed: optional(fields({ at: finite, offset: finite, run: LABEL_RUN })),
  dodge: optional((v, path) => { if (v !== false) fail(path, 'is not false'); }),
};

const lookRoute = fields({
  waypoints: listOf(vec2),
  ends: (v, path) => {
    listOf(vec2)(v, path);
    if ((v as unknown[]).length !== 2) fail(path, 'is not a pair of points');
  },
});

const doc = fields({
  pipeline,
  places: recordOf(vec2),
  pages: optional(listOf(fields({ id: string, name: optional(string), width: size, height: size, meta: optional(recordOf(() => {})) }))),
  laneOrder: optional(listOf(string)),
  routes: optional(recordOf(listOf(vec2))),
  lookRoutes: optional(fields({ rack: optional(recordOf(lookRoute)), lanes: optional(recordOf(lookRoute)) })),
  labels: optional(recordOf(fields({ ...LABEL_FIELDS, draggedFrom: optional(fields(LABEL_FIELDS)) }))),
  clusterBoxes: optional(recordOf(box)),
});

/** `value` as an {@link EffectDoc}, as `JSON.parse` reads one. Throws an {@link EffectDocShapeError} naming the first
 *  invalid field. */
export function readEffectDoc(value: unknown): EffectDoc {
  const named = withClusterNames(value);
  doc(named, 'doc');
  const parsed = named as EffectDoc;
  const pageIds = new Set<string>();
  parsed.pages?.forEach(({ id }, index) => {
    if (pageIds.has(id)) fail(`doc.pages[${index}].id`, 'duplicates a page ID');
    pageIds.add(id);
  });
  return parsed;
}

/** `raw` with `old` renamed `now`, the old name dropped; `raw` itself when it has no `old`. A value under both keeps
 *  `now`'s. */
function renamed(raw: Raw, old: string, now: string): Raw {
  if (!Object.hasOwn(raw, old)) return raw;
  const { [old]: was, ...rest } = raw;
  return Object.hasOwn(rest, now) ? rest : { ...rest, [now]: was };
}

/** A doc saved before clusters were named so: its pipeline's `groups` and its `groupBoxes` under their names now. */
function withClusterNames(value: unknown): unknown {
  if (!isRaw(value)) return value;
  const out = renamed(value, 'groupBoxes', 'clusterBoxes');
  const pipeline = getOwn(out, 'pipeline');
  if (!isRaw(pipeline)) return out;
  const next = renamed(pipeline, 'groups', 'clusters');
  return next === pipeline ? out : { ...out, pipeline: next };
}
