/** What the Mermaid sequence writer does with every field of a sequence. `../plotCoverage.test.ts` holds it to this. */
import type { NodeStyle } from '@weasel-js/diagram';
import type { SequenceCoverage } from '../../plotCoverage';

const NAMED = { inert: 'names it for an edit, and a reader names each by its place' };
const SIZE = { inert: 'a page is as big as what is laid out on it when it is read' };
const HEADS = 'Participants\' colors and roles were dropped.';
const OTHER_COLORS = 'Colors on loops, alts, and other fragments were dropped.';

/** Whether `colors` sets none of `fields`, the ones a thing is drawn in. */
const setsNone = (colors: Partial<NodeStyle>, fields: readonly (keyof NodeStyle)[]): boolean => fields.every((f) => colors[f] === undefined);

/** The colors of a box or region, whose border is always one thin solid line. */
const fillAlone = (lost: string) => {
  const border = { inert: 'its border is drawn thin and solid whatever this says' };
  const header = { inert: 'it has no header row' };
  return { fill: 'kept', stroke: { lost }, text: { lost }, strokeWidth: border, dash: border, header, headerText: header } as const;
};

const mark = { participant: 'kept' } as const;

export const SEQUENCE_COVERAGE: SequenceCoverage = {
  page: { id: { inert: 'a file of one page names it by its name' }, name: 'kept', width: SIZE, height: SIZE, data: 'kept' },
  data: { participants: 'kept', steps: 'kept', boxes: 'kept', autonumber: 'kept' },
  participant: {
    id: 'kept', label: 'kept', outline: 'kept',
    style: { lost: HEADS, unless: (v) => v === 'default' },
    colors: { lost: HEADS, unless: (v) => setsNone(v, ['fill', 'stroke', 'text', 'strokeWidth', 'dash']) },
  },
  steps: {
    message: {
      id: NAMED, from: 'kept', to: 'kept', text: 'kept', line: 'kept', head: 'kept', both: 'kept', deactivate: 'kept',
      // Mermaid has no flag for activating the sender, and an open head is always asynchronous, whatever the field says.
      activate: 'warned', async: 'warned',
    },
    note: { id: NAMED, over: 'kept', side: 'kept', text: 'kept' },
    activate: mark, deactivate: mark, create: mark, destroy: mark,
    fragment: {
      id: NAMED, type: 'kept', sections: 'kept',
      // `regionColors` says what a region loses of its own.
      colors: { lost: OTHER_COLORS, unless: (v) => setsNone(v, ['fill', 'stroke', 'text']), carries: (_v, f) => f.type === 'region' },
    },
  },
  section: { id: NAMED, label: 'kept', steps: 'kept' },
  box: { id: NAMED, label: 'kept', members: 'kept', colors: 'kept' },
  boxColors: fillAlone('Box colors other than the fill were dropped.'),
  regionColors: fillAlone('Region colors other than the fill were dropped.'),
};
