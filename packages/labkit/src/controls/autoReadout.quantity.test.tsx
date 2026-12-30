import type { PrefLeaf } from '@weasel-js/prefs';
import { METRIC_MM } from '@weasel-js/quantity';
import { describe, expect, it } from 'vitest';
import { summarizeAuto } from './inDialog';

const margin = {
  kind: 'quantity',
  name: 'Margin',
  description: '',
  default: 12,
  units: METRIC_MM,
} as PrefLeaf;

describe('the auto readout of a quantity', () => {
  it('writes a bare number as any computed one, cut to 6 significant digits, with no unit', () => {
    expect(summarizeAuto(12, margin)).toBe('12');
    expect(summarizeAuto(0.1 + 0.2, margin)).toBe('0.3');
    expect(summarizeAuto(1234.5678, margin)).toBe('1234.57');
  });

  it('writes one held in a unit as its field does', () => {
    expect(summarizeAuto({ value: 12, unit: 'mm' }, margin)).toBe('12mm');
  });
});
