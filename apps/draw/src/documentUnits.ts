import type { UnitScope } from '@weasel-js/core';
import { CSS_LENGTH_UNITS, type UnitValue } from '@weasel-js/quantity';

/** The scope the rulers read the document in: points and inches. Metric is left out so the
 *  labeled step stays in one system at every zoom. */
export const DOCUMENT_SCOPE: UnitScope = { system: { base: 'px', units: { px: 1, pt: CSS_LENGTH_UNITS.pt, in: CSS_LENGTH_UNITS.in } } };

const ROUND = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

/** The labeled steps the rulers choose among: whole points and inches, so no label reads in px. */
export const RULER_LENGTHS: readonly UnitValue[] = [
  ...ROUND.map((value) => ({ value, unit: 'pt' })),
  ...ROUND.map((value) => ({ value, unit: 'in' })),
];
