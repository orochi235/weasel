/** What keeps a sequence or plot page's data from being drawn, checked as deep as the Diagram JSON reader checks a graph's. */
import type { PlotData, PlotKind } from '@weasel-js/plot';
import { getOwn } from '@weasel-js/registry';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const hasId = (value: unknown): boolean => isRecord(value) && typeof value.id === 'string';

const isStringList = (value: unknown): boolean => Array.isArray(value) && value.every((m) => typeof m === 'string');

const MARKS: readonly unknown[] = ['activate', 'deactivate', 'create', 'destroy'];

/** Whether `step` is a sequence step a layout can place, a fragment's sections and their steps with it. */
function isStep(step: unknown): boolean {
  if (!isRecord(step)) return false;
  switch (step.kind) {
    case 'message': return typeof step.id === 'string' && typeof step.from === 'string' && typeof step.to === 'string';
    case 'note': return typeof step.id === 'string' && isStringList(step.over);
    case 'fragment':
      return typeof step.id === 'string' && Array.isArray(step.sections)
        && step.sections.every((s) => isRecord(s) && Array.isArray(s.steps) && s.steps.every(isStep));
    default: return MARKS.includes(step.kind) && typeof step.participant === 'string';
  }
}

/** What keeps sequence `data` from being drawn, as the end of a sentence after the page's `label`, or `null` for none. */
export function sequenceDataProblem(d: Record<string, unknown>, label: string): string | null {
  if (!Array.isArray(d.participants) || !Array.isArray(d.steps)) return `${label}whose sequence data has no participants and steps lists`;
  if (!d.participants.every(hasId)) return `${label}with a participant that has no string id`;
  if (!d.steps.every(isStep)) return `${label}with a step that is not a message, note, mark, or fragment it could place`;
  const boxes = d.boxes;
  if (boxes !== undefined && !(Array.isArray(boxes) && boxes.every((b) => hasId(b) && isStringList((b as Record<string, unknown>).members)))) {
    return `${label}whose boxes is not a list of items with string ids and member lists`;
  }
  return null;
}

/** The lists each kind of chart is compiled from. */
const PLOT_LISTS: { readonly [K in PlotKind]: readonly (keyof Extract<PlotData, { kind: K }>)[] } = {
  xychart: ['series'],
  gantt: ['sections'],
  timeline: ['sections'],
  pie: ['slices'],
  quadrant: ['points'],
  journey: ['sections'],
  gitgraph: ['commands'],
  sankey: ['links'],
  packet: ['fields'],
  radar: ['axes', 'curves'],
};

/** What keeps plot `data` from being drawn, as the end of a sentence after the page's `label`, or `null` for none. */
export function plotDataProblem(d: Record<string, unknown>, label: string): string | null {
  const kind = d.kind;
  const lists = typeof kind === 'string' ? getOwn(PLOT_LISTS, kind as PlotKind) as readonly string[] | undefined : undefined;
  if (lists === undefined) return `${label}whose plot data has no chart kind this reader knows`;
  for (const key of lists) {
    const list = getOwn(d, key);
    if (!Array.isArray(list) || !list.every(isRecord)) return `${label}whose ${kind} data has no ${key} list`;
  }
  return null;
}
