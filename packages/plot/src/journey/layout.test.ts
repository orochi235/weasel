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

  it('keeps neighboring steps\' actor dots apart in a narrow band', () => {
    const four = ['a', 'b', 'c', 'd'];
    const tasks = Array.from({ length: 10 }, (_, k) => ({ name: '', score: 3, actors: k < 2 ? four : [] }));
    const { marks } = compile({ kind: 'journey', sections: [{ tasks }] }, { width: 400, height: 300 });
    const dots = (task: number) => marks.filter((m) => m.key.startsWith(`task:actor:0:${task}:`)).map((m) => m.pose);
    const rightOfFirst = Math.max(...dots(0).map((p) => p.x + p.width));
    const leftOfSecond = Math.min(...dots(1).map((p) => p.x));
    expect(dots(0)).toHaveLength(4);
    expect(rightOfFirst).toBeLessThan(leftOfSecond);
  });

  it('puts step names in rows so none overlaps another', () => {
    const names = ['Confirm shipping address', 'Review payment details', 'Choose delivery slot', 'Apply discount code', 'Place the order', 'Read confirmation'];
    const { marks } = compile({ kind: 'journey', sections: [{ tasks: names.map((name) => ({ name, score: 3, actors: [] })) }] }, { width: 400, height: 400 });
    const labels = marks.filter((m) => m.key.startsWith('task:label:')).map((m) => m.pose);
    expect(labels).toHaveLength(names.length);
    labels.forEach((a, i) => {
      for (const b of labels.slice(i + 1)) {
        const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }
    });
  });

  it('lays a tall actor legend out in columns within the plot\'s height', () => {
    const actors = Array.from({ length: 12 }, (_, k) => `Actor ${k}`);
    const { layout, marks } = compile({ kind: 'journey', sections: [{ tasks: [{ name: 'a', score: 3, actors }] }] }, { width: 800, height: 180 });
    const swatches = marks.filter((m) => m.key.startsWith('legend:actor:')).map((m) => m.pose);
    expect(swatches).toHaveLength(12);
    for (const p of swatches) {
      expect(p.y).toBeGreaterThanOrEqual(layout.plot.y);
      expect(p.y + p.height).toBeLessThanOrEqual(layout.plot.y + layout.plot.height);
      expect(p.x).toBeGreaterThan(layout.plot.x + layout.plot.width);
    }
    expect(new Set(swatches.map((p) => p.x)).size).toBeGreaterThan(1);
  });

  it('keeps the dots of a narrow step\'s actors apart, inside the step', () => {
    const tasks = Array.from({ length: 36 }, () => ({ name: '', score: 3, actors: ['Design', 'Support'] }));
    const { marks, layout } = compile({ kind: 'journey', sections: [{ tasks }] }, { width: 320, height: 300 });
    const dots = marks.filter((m) => m.key.startsWith('task:actor:')).map((m) => m.pose);
    expect(layout.steps.step).toBeLessThan(9);
    expect(dots).toHaveLength(72);
    dots.slice(1).forEach((p, i) => expect(p.x).toBeGreaterThan(dots[i]!.x + dots[i]!.width));
  });

  it('staggers section headings so none overlaps another, each centered on its own span', () => {
    const heads = ['Finding the product', 'Paying for the order', 'Waiting for delivery', 'Unboxing'];
    const sections = [{ tasks: [{ name: 'z', score: 3, actors: [] }] }, ...heads.map((name, k) => ({
      name, tasks: Array.from({ length: k === 1 ? 2 : 1 }, () => ({ name: 'a', score: 3, actors: [] })),
    }))];
    const { layout, get } = compile({ kind: 'journey', sections }, { width: 600, height: 400 });
    const labels = heads.map((_, k) => get(`section:label:${k + 1}`).pose);
    labels.forEach((a, i) => {
      const span = get(`section:${i + 1}`).pose;
      expect(a.x + a.width / 2).toBeCloseTo(span.x + span.width / 2);
      expect(a.y).toBeGreaterThanOrEqual(span.y);
      expect(a.y + a.height).toBeLessThanOrEqual(span.y + span.height);
      expect(span.y).toBeGreaterThanOrEqual(0);
      expect(span.y + span.height).toBeLessThan(layout.plot.y);
      for (const b of labels.slice(i + 1)) {
        expect(a.x + a.width <= b.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
      }
    });
    expect(new Set(labels.map((p) => p.y)).size).toBe(2);
  });

  it('keeps half a short chart for the plot however long the headings and names', () => {
    const sections = Array.from({ length: 8 }, (_, k) => ({ name: `Heading ${k} ${'h'.repeat(40)}`, tasks: [{ name: 'n'.repeat(60), score: 3, actors: [] }] }));
    const { layout } = compile({ kind: 'journey', sections }, { width: 400, height: 260 });
    expect(layout.plot.height).toBeGreaterThanOrEqual((260 - 12 - 24 - (12 + 26)) / 2);
  });
});
