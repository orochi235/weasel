import { describe, expect, it } from 'vitest';
import type { PlotMark } from '../marks/types';
import { PLOT_THEME } from '../theme';
import { compileJourney } from './compile';
import type { JourneyData } from './types';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const compile = (data: JourneyData, size: { width: number; height: number }) => {
  const { marks, layout } = compileJourney(data, size, PLOT_THEME, measure);
  return { layout, marks, get: (key: string) => marks.find((m) => m.key === key)! };
};
const ruleEnds = (m: PlotMark) => {
  const { y, height } = m.pose;
  return { top: y, bottom: y + height };
};

describe('compileJourney layout', () => {
  it('keeps a step\'s stem above the baseline in a short chart', () => {
    const { layout, get } = compile({ kind: 'journey', sections: [{ tasks: [{ name: 'a', score: 1, actors: [] }] }] }, { width: 300, height: 100 });
    const baseline = layout.plot.y + layout.plot.height;
    expect(ruleEnds(get('task:rule:0:0')).bottom).toBeLessThanOrEqual(baseline + 1e-9);
  });
});
