/** Holds a format's chart and sequence tables to its writer: every field of a page, its data, and the records in it, set one at a time. */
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

/** A page or a record in one: its name, the table that rules it, its fields' values, and the page that holds it. */
interface Entry { name: string; table: Coverage<object>; base: object; samples: Samples<object>; page(item: object): DocumentPage }

const pageEntry = (kind: 'plot' | 'sequence', table: unknown, base: object, samples: unknown): Entry =>
  ({ name: 'page', table: table as Coverage<object>, base, samples: samples as Samples<object>, page: (item) => ({ kind, ...item }) as DocumentPage });

const recordEntry = (kind: 'plot' | 'sequence', name: string, table: unknown, sample: unknown): Entry => {
  const { base, samples, within } = sample as Sample;
  return { name, table: table as Coverage<object>, base, samples, page: (item) => ({ kind, ...SHEET, data: within(item) }) as DocumentPage };
};

/** A chart page, and every record kind of a chart. */
function plotEntries(c: PlotCoverage): Entry[] {
  const group = (name: string, tables: object, samples: object): Entry[] => Object.entries(samples)
    .map(([key, sample]) => recordEntry('plot', `${name}${key}`, (tables as Record<string, unknown>)[key], sample));
  return [
    pageEntry('plot', c.page, BASE_PLOT_PAGE, PLOT_PAGE_SAMPLES),
    ...group('', c.data, PLOT_SAMPLES), ...group('x axis ', c.xAxis, X_AXIS_SAMPLES), ...group('start ', c.ganttStart, GANTT_START_SAMPLES),
    ...group('end ', c.ganttEnd, GANTT_END_SAMPLES), ...group('git ', c.gitCommand, GIT_COMMAND_SAMPLES), ...group('', c.records, RECORD_SAMPLES),
  ];
}

/** A sequence page, and every record kind of a sequence. */
function sequenceEntries(c: SequenceCoverage): Entry[] {
  const entry = (name: string, table: unknown, sample: unknown) => recordEntry('sequence', name, table, sample);
  return [
    pageEntry('sequence', c.page, BASE_SEQUENCE_PAGE, SEQUENCE_PAGE_SAMPLES),
    entry('sequence', c.data, SEQUENCE_DATA_SAMPLE), entry('participant', c.participant, PARTICIPANT_SAMPLE),
    ...Object.entries(STEP_SAMPLES).map(([kind, sample]) => entry(kind, c.steps[kind as 'message'], sample)),
    entry('section', c.section, sectionSample('alt')), entry('box', c.box, BOX_SAMPLE),
    entry('box colors', c.boxColors, BOX_COLOR_SAMPLE), entry('region colors', c.regionColors, REGION_COLOR_SAMPLE),
  ];
}

/** The faults of one table. A writer may state a default, so a `same` value may change the text, and must not add a warning. */
function sweep({ name, table, base, samples, page }: Entry, writeDoc: Write): string[] {
  const write = (item: object) => writePage(writeDoc, page(item));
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
export const sweepPlots = (coverage: PlotCoverage, write: Write): string[] => plotEntries(coverage).flatMap((e) => sweep(e, write));

/** {@link sweepPlots} for a sequence. */
export const sweepSequence = (coverage: SequenceCoverage, write: Write): string[] => sequenceEntries(coverage).flatMap((e) => sweep(e, write));

/** Every page the sweeps write: each value of a chart or sequence page, and of each record in one, set alone. */
export function* sampledPages(): Iterable<{ name: string; page: DocumentPage }> {
  const none = {} as never;
  const all = [
    ...plotEntries(new Proxy({}, { get: () => none }) as PlotCoverage),
    ...sequenceEntries(new Proxy({}, { get: () => none }) as SequenceCoverage),
  ];
  for (const { name, base, samples, page } of all) {
    for (const [field, sample] of Object.entries(samples) as [string, Samples<{ x: unknown }>['x']][]) {
      for (const value of [...sample.changes, ...(sample.same ?? [])]) {
        yield {
          name: `${name}.${field} = ${JSON.stringify(value)}`,
          page: page({ ...base, ...sample.given, [field]: value }),
        };
      }
    }
  }
}
