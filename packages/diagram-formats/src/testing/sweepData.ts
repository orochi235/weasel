/** Holds a format's chart and sequence tables to its writer: every field of a page, its data, and the records in it, set one at a time. */
import type { PlotData } from '@weasel-js/plot';
import type { SequenceData } from '@weasel-js/diagram';
import { deepEqual, type Coverage } from '@weasel-js/registry';
import { sweepCoverage, type Samples, type Swept } from '@weasel-js/registry/testing/sweepCoverage';
import type { DiagramDocument, DocumentPage, ExportResult } from '../document';
import type { PlotCoverage, SequenceCoverage } from '../plotCoverage';
import {
  BASE_PLOT_PAGE, GANTT_END_SAMPLES, GANTT_START_SAMPLES, GIT_COMMAND_SAMPLES, PLOT_PAGE_SAMPLES, PLOT_SAMPLES, RECORD_SAMPLES, X_AXIS_SAMPLES,
} from './plotSamples';
import {
  BASE_SEQUENCE_PAGE, BOX_COLOR_SAMPLE, BOX_SAMPLE, PARTICIPANT_SAMPLE, REGION_COLOR_SAMPLE, SEQUENCE_DATA_SAMPLE, SEQUENCE_PAGE_SAMPLES, STEP_SAMPLES, sectionSample,
} from './sequenceSamples';

type Write = (doc: DiagramDocument) => ExportResult;
interface Sample { base: object; samples: Samples<object>; within(item: object): object }

const SHEET = { id: 'p', width: 800, height: 500 };

/** Every field of every record, as its name, the table that rules it, its values, and the page that holds it. */
type Entry = readonly [name: string, table: Coverage<object>, sample: Sample];

/** Every record kind of a chart. */
function plotEntries(c: PlotCoverage): Entry[] {
  const group = (name: string, tables: object, samples: object): Entry[] => Object.entries(samples)
    .map(([key, sample]) => [`${name}${key}`, (tables as Record<string, Coverage<object>>)[key]!, sample as Sample]);
  return [
    ...group('', c.data, PLOT_SAMPLES), ...group('x axis ', c.xAxis, X_AXIS_SAMPLES), ...group('start ', c.ganttStart, GANTT_START_SAMPLES),
    ...group('end ', c.ganttEnd, GANTT_END_SAMPLES), ...group('git ', c.gitCommand, GIT_COMMAND_SAMPLES), ...group('', c.records, RECORD_SAMPLES),
  ];
}

const sequenceEntries = (c: SequenceCoverage): Entry[] => ([
  ['sequence', c.data, SEQUENCE_DATA_SAMPLE], ['participant', c.participant, PARTICIPANT_SAMPLE],
  ...Object.entries(STEP_SAMPLES).map(([kind, sample]) => [kind, c.steps[kind as 'message'], sample]),
  ['section', c.section, sectionSample('alt')], ['box', c.box, BOX_SAMPLE], ['box colors', c.boxColors, BOX_COLOR_SAMPLE], ['region colors', c.regionColors, REGION_COLOR_SAMPLE],
] as unknown as Entry[]);

/** The faults of one table. A writer may state a default, so a `same` value may change the text, and must not add a warning. */
function sweep(name: string, table: Coverage<object>, base: object, samples: Samples<object>, write: (item: object) => Swept): string[] {
  const faults = sweepCoverage({ base, table, samples, write }).filter((f) => !/ means unset, and changed the (?:output|warnings)\.$/.test(f));
  for (const [field, sample] of Object.entries(samples) as [string, Samples<{ x: unknown }>['x']][]) {
    const item = { ...base, ...sample.given };
    const { warnings } = write(item);
    for (const value of sample.same ?? []) {
      const said = write({ ...item, [field]: value }).warnings;
      if (!deepEqual(said, warnings)) faults.push(`${field} = ${JSON.stringify(value)} means unset, and warned: ${said.join(' ')}`);
    }
  }
  return [...new Set(faults)].map((f) => `${name}: ${f}`);
}

const writePage = (write: Write, page: DocumentPage): Swept => {
  const { text, warnings } = write({ pages: [page] });
  return { out: text, warnings };
};

/** Every fault of `coverage` against `write`, each naming its record and field. */
export function sweepPlots(coverage: PlotCoverage, write: Write): string[] {
  return [
    ...sweep('page', coverage.page as Coverage<object>, BASE_PLOT_PAGE, PLOT_PAGE_SAMPLES as Samples<object>,
      (page) => writePage(write, { kind: 'plot', ...page } as DocumentPage)),
    ...plotEntries(coverage).flatMap(([name, table, { base, samples, within }]) =>
      sweep(name, table, base, samples, (item) => writePage(write, { kind: 'plot', ...SHEET, data: within(item) as PlotData }))),
  ];
}

/** {@link sweepPlots} for a sequence. */
export function sweepSequence(coverage: SequenceCoverage, write: Write): string[] {
  return [
    ...sweep('page', coverage.page as Coverage<object>, BASE_SEQUENCE_PAGE, SEQUENCE_PAGE_SAMPLES as Samples<object>,
      (page) => writePage(write, { kind: 'sequence', ...page } as DocumentPage)),
    ...sequenceEntries(coverage).flatMap(([name, table, { base, samples, within }]) =>
      sweep(name, table, base, samples, (item) => writePage(write, { kind: 'sequence', ...SHEET, data: within(item) as SequenceData }))),
  ];
}

/** Every page the sweeps write: each chart and sequence sample, each value in it set alone. */
export function* sampledPages(): Iterable<{ name: string; page: DocumentPage }> {
  const none = {} as never;
  const all = [
    ...plotEntries(new Proxy({}, { get: () => none }) as PlotCoverage).map((e) => ['plot', e] as const),
    ...sequenceEntries(new Proxy({}, { get: () => none }) as SequenceCoverage).map((e) => ['sequence', e] as const),
  ];
  for (const [kind, [name, , { base, samples, within }]] of all) {
    for (const [field, sample] of Object.entries(samples) as [string, Samples<{ x: unknown }>['x']][]) {
      for (const value of [...sample.changes, ...(sample.same ?? [])]) {
        yield {
          name: `${name}.${field} = ${JSON.stringify(value)}`,
          page: { kind, ...SHEET, data: within({ ...base, ...sample.given, [field]: value }) } as DocumentPage,
        };
      }
    }
  }
}
