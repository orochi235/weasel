/** What keeps a sequence or plot page's data, or a graph page's embed, from being drawn, checked as deep as the Diagram
 *  JSON reader checks a graph's. */
import type { PlotData, PlotKind } from '@weasel-js/plot';
import { getOwn } from '@weasel-js/registry';
import { ifRecord, sequenceChecks, type CheckerOf, type SequenceChecks } from './jsonPlotFields';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const hasId = (value: unknown): boolean => isRecord(value) && typeof value.id === 'string';

const isStringList = (value: unknown): boolean => Array.isArray(value) && value.every((m) => typeof m === 'string');

const MARKS: readonly unknown[] = ['activate', 'deactivate', 'create', 'destroy'];

/** Whether `steps` is a list of steps a layout can place, a fragment's sections and their steps with it. Each step's fields are checked on
 *  the way, since walking a long sequence twice costs more than checking it. */
function isStepList(steps: unknown, check: SequenceChecks): boolean {
  if (!Array.isArray(steps)) return false;
  for (const step of steps as unknown[]) {
    if (step === null || typeof step !== 'object') return false;
    const s = step as Record<string, unknown>;
    switch (s.kind) {
      case 'message':
        if (typeof s.id !== 'string' || typeof s.from !== 'string' || typeof s.to !== 'string') return false;
        check.message(s);
        break;
      case 'note':
        if (typeof s.id !== 'string' || !isStringList(s.over)) return false;
        check.note(s);
        break;
      case 'fragment':
        if (typeof s.id !== 'string' || !Array.isArray(s.sections)) return false;
        check.fragment(s);
        ifRecord(s.colors, check.colors);
        for (const [index, section] of (s.sections as unknown[]).entries()) {
          if (!isRecord(section) || (section.id !== undefined && typeof section.id !== 'string')) return false;
          section.id ??= String(index);
          check.section(section);
          if (!isStepList(section.steps, check)) return false;
        }
        break;
      default:
        if (!MARKS.includes(s.kind) || typeof s.participant !== 'string') return false;
        check.mark(s);
    }
  }
  return true;
}

/** What keeps sequence `data` from being drawn, as the end of a sentence after the page's `label`, or `null` for none. Every field of
 *  it is checked by `of` as it is walked. */
export function sequenceDataProblem(d: Record<string, unknown>, label: string, of: CheckerOf): string | null {
  const check = sequenceChecks(of);
  check.data(d);
  if (!Array.isArray(d.participants) || !Array.isArray(d.steps)) return `${label}whose sequence data has no participants and steps lists`;
  if (!d.participants.every(hasId)) return `${label}with a participant that has no string id`;
  for (const p of d.participants as Record<string, unknown>[]) {
    check.participant(p);
    ifRecord(p.colors, check.colors);
  }
  if (!isStepList(d.steps, check)) return `${label}with a step that is not a message, note, mark, or fragment it could place`;
  const boxes = d.boxes;
  if (boxes !== undefined && !(Array.isArray(boxes) && boxes.every((b) => hasId(b) && isStringList((b as Record<string, unknown>).members)))) {
    return `${label}whose boxes is not a list of items with string ids and member lists`;
  }
  for (const b of (boxes ?? []) as Record<string, unknown>[]) {
    check.box(b);
    ifRecord(b.colors, check.colors);
  }
  return null;
}

type Check = (value: unknown) => boolean;

const str: Check = (v) => typeof v === 'string';
const num: Check = (v) => typeof v === 'number';
const nums: Check = (v) => Array.isArray(v) && v.every(num);
const fields = (shape: Readonly<Record<string, Check>>): Check => {
  const keys = Object.keys(shape);
  const checks = Object.values(shape);
  return (v) => {
    if (!isRecord(v)) return false;
    for (let i = 0; i < keys.length; i++) if (!checks[i]!(getOwn(v, keys[i]!))) return false;
    return true;
  };
};
const listOf = (item: Check): Check => (v) => Array.isArray(v) && v.every(item);
/** A record whose `kind` names one of `kinds`, with that kind's fields. */
const byKind = (kinds: Readonly<Record<string, Readonly<Record<string, Check>>>>): Check => {
  const checks = new Map<unknown, Check>(Object.entries(kinds).map(([kind, shape]) => [kind, fields(shape)]));
  let last: unknown;
  let check: Check | undefined;
  // Most items are of the kind of the one before.
  return (v) => {
    if (!isRecord(v)) return false;
    if (v.kind !== last) check = checks.get(last = v.kind);
    return check?.(v) === true;
  };
};

const ganttTask = fields({
  name: str,
  start: byKind({ date: { date: str }, after: { ids: isStringList }, previous: {} }),
  end: byKind({ date: { date: str }, duration: { amount: num, unit: str }, until: { ids: isStringList } }),
});

/** The lists each kind of chart is compiled from, and what each entry needs to be drawn. */
const PLOT_LISTS: { readonly [K in PlotKind]: Readonly<Partial<Record<keyof Extract<PlotData, { kind: K }>, Check>>> } = {
  xychart: { series: fields({ kind: (v) => v === 'bar' || v === 'line', values: nums }) },
  gantt: { sections: fields({ tasks: listOf(ganttTask) }) },
  timeline: { sections: fields({ periods: listOf(fields({ label: str, events: isStringList })) }) },
  pie: { slices: fields({ label: str, value: num }) },
  quadrant: { points: fields({ name: str, x: num, y: num }) },
  journey: { sections: fields({ tasks: listOf(fields({ name: str, score: num, actors: isStringList })) }) },
  gitgraph: {
    commands: byKind({ commit: {}, branch: { name: str }, checkout: { name: str }, merge: { branch: str }, 'cherry-pick': { id: str } }),
  },
  sankey: { links: fields({ source: str, target: str, value: num }) },
  packet: { fields: fields({ start: num, end: num, label: str }) },
  radar: { axes: fields({ id: str }), curves: fields({ id: str, values: nums }) },
};

/** What keeps plot `data` from being drawn, as the end of a sentence after the page's `label`, or `null` for none. */
export function plotDataProblem(d: Record<string, unknown>, label: string): string | null {
  const kind = d.kind;
  const lists = typeof kind === 'string' ? getOwn(PLOT_LISTS, kind as PlotKind) as Readonly<Record<string, Check>> | undefined : undefined;
  if (lists === undefined) return `${label}whose plot data has no chart kind this reader knows`;
  for (const [key, entry] of Object.entries(lists)) {
    const list = getOwn(d, key);
    if (!Array.isArray(list) || !list.every(isRecord)) return `${label}whose ${kind} data has no ${key} list`;
    if (!list.every(entry)) return `${label}whose ${kind} data has a ${key} entry missing a field it is drawn from`;
  }
  return null;
}

/** The fields of a chart or a sequence that hold a number, or a list of them. */
const NUMBERS: ReadonlySet<string> = new Set([
  'values', 'score', 'value', 'x', 'y', 'start', 'end', 'amount', 'min', 'max', 'ticks', 'order', 'bitsPerRow', 'radius', 'strokeWidth', 'autonumber',
]);

/** A chart's or a sequence's data with what JSON writes as `null` as it was: a number that is not one, as a value a chart is
 *  missing is, and a quadrant with no label. Any other `null` is the file's own, and stays. */
export function withoutNulls(value: unknown, key = ''): unknown {
  if (value === null) return NUMBERS.has(key) ? Number.NaN : key === 'quadrants' ? undefined : null;
  if (Array.isArray(value)) return value.map((v) => withoutNulls(v, key));
  if (typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withoutNulls(v, k)]));
}

const BOX_KEYS = ['x', 'y', 'width', 'height'] as const;

/** What keeps graph page embed `e` from being drawn, as the end of a sentence after the page's `label`, or `null` for
 *  none: a string id, a kind, a finite box, a container named by a string when named, and data of its kind. */
export function embedProblem(e: unknown, label: string, of: CheckerOf): string | null {
  if (!isRecord(e) || typeof e.id !== 'string') return `${label}with an embed that has no string id`;
  const name = `${label}with embed ${JSON.stringify(e.id)} `;
  if (e.kind !== 'plot' && e.kind !== 'sequence') return `${name}that is neither a plot nor a sequence`;
  const box = e.box;
  if (!isRecord(box) || !BOX_KEYS.every((k) => typeof box[k] === 'number' && Number.isFinite(box[k]))) return `${name}that has no finite box`;
  if (e.container !== undefined && typeof e.container !== 'string') return `${name}whose container is not a string id`;
  if (e.rotation !== undefined && !(typeof e.rotation === 'number' && Number.isFinite(e.rotation))) return `${name}whose rotation is not a finite number`;
  const t = e.transform;
  if (t !== undefined && !(Array.isArray(t) && t.length === 4 && t.every((n) => typeof n === 'number' && Number.isFinite(n)))) {
    return `${name}whose transform is not four finite numbers`;
  }
  if (!isRecord(e.data)) return `${name}with no data object`;
  return e.kind === 'plot' ? plotDataProblem(e.data, name) : sequenceDataProblem(e.data, name, of);
}
