import { expect, it } from 'vitest';
import { resolveKeyEasing, sampleTrack, type Clip, type ClipKey, type ClipSampledTrack } from '@weasel-js/animator';
import { pathFromD, pathLengthTable } from '@weasel-js/geom';
import type { SvgPathNode } from '../types';
import { planClip, serializeAnimated, type ClipFormat, type PlannedTrack } from './plan';

const path: SvgPathNode = {
  kind: 'path', id: 'line', path: pathFromD('M0 0L100 0'), fill: { kind: 'none' },
  stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, trim: { start: { length: 25 } } },
};
const track = (prop: string, keys: ClipKey[], options?: Partial<ClipSampledTrack>): ClipSampledTrack =>
  ({ kind: 'sampled', target: `line.${prop}`, keys, ...options });
const clip = (...tracks: ClipSampledTrack[]): Clip => ({ version: 1, duration: 1000, tracks });
const end = track('trim.end', [{ t: 0, value: 0.6 }, { t: 1000, value: 1 }]);
function exportPlan(tracks: ClipSampledTrack[], node = path, format: ClipFormat = 'CSS') {
  const warnings: string[] = [];
  let planned: PlannedTrack[] = [];
  serializeAnimated([node], clip(...tracks), { viewBox: { x: 0, y: 0, width: 200, height: 100 }, onWarn: (m) => warnings.push(m) }, format, (plan) => {
    planned = plan.tracks;
    return {};
  });
  const keys = (prop: string): ClipKey[] => {
    const result = planned.find((item) => item.prop === prop);
    return result?.still ? [result.still] : result?.frames ?? [];
  };
  return { warnings, keys };
}
const at = (keys: ClipKey[], t: number) => sampleTrack({ kind: 'sampled', keys }, t);

it.each(['CSS', 'SMIL', 'Lottie'] as const)('settles weights before planning %s tracks', (format) => {
  const warn = (message: string) => warnings.push(message);
  const warnings: string[] = [];
  const kinds = new Map([['line', 'path']] as const);
  const opacity = [{ t: 0, value: 0.8 }];
  const plan = planClip(clip(track('opacity', opacity, { weight: 0.5 }), track('opacity', opacity, { weight: 'fade' }),
    track('opacity', opacity, { weight: 0 }), track('opacity', opacity, { weight: 0.25, composite: 'add' })), kinds, format, warn);
  expect(plan.tracks.map((t) => t.frames[0]?.value)).toEqual(format === 'Lottie' ? [] : [0.2]);
  expect(warnings.filter((m) => m.includes('weight'))).toHaveLength(2);
});

it.each(['CSS', 'SMIL'] as const)('keeps the replacing trim beneath unsupported %s layers', (format) => {
  const output = exportPlan([end, track('trim.end', [{ t: 0, value: 0.4 }], { composite: 'add' }),
    track('trim.end', [{ t: 0, value: 0.5 }], { weight: 0.5 })], path, format);
  expect(at(output.keys('stroke-dasharray'), 1000)).toEqual([0.75, 1.0001]);
  expect(output.warnings).toHaveLength(2);
});

it('measures animated geometry in the stroke frame under nonuniform scaling', () => {
  const node: SvgPathNode = {
    ...path, rotation: undefined, frame: [2, 0, 0, 1, 0, 0],
    stroke: { ...path.stroke!, trim: { pace: 'anchor', start: 0.5 } },
  };
  const d = track('d', [{ t: 0, value: 'M0 0L100 0L100 100' }, { t: 1000, value: 'M0 0L100 0L100 200' }]);
  expect(at(exportPlan([track('trim.end', [{ t: 0, value: 1 }]), d], node).keys('stroke-dashoffset'), 0)).toBeCloseTo(-0.5);
});

it('ignores future multi-subpath geometry when checking whether a trim can draw', () => {
  const output = exportPlan([end, track('d', [{ t: 2000, value: 'M0 0L200 0M0 20L200 20' }])]);
  expect(output.keys('stroke-dasharray')).not.toHaveLength(0);
});

it.each([
  [2000, -0.25],
  [0, -0.125],
])('measures a resting length against the path playing with a d key at %i ms', (t, offset) => {
  const d = [{ t, value: 'M0 0L200 0' }];
  if (t > 0) d.push({ t: 3000, value: 'M0 0L300 0' });
  expect(at(exportPlan([end, track('d', d)]).keys('stroke-dashoffset'), 0)).toBeCloseTo(offset);
});

it('keeps native CSS steps on a visible trim without a fallback warning', () => {
  const output = exportPlan([track('trim.end', [{ t: 0, value: 0.6 }, { t: 1000, value: 1, easing: { steps: 6000 } }])]);
  expect(output.keys('stroke-dasharray').at(-1)?.easing).toEqual({ steps: 6000 });
  expect(output.warnings).toEqual([]);
});

it.each([1, 4])('keeps a resting trim length through a %i-step path change', (steps) => {
  const d = track('d', [{ t: 0, value: 'M0 0L100 0' }, { t: 1000, value: 'M0 0L200 0', easing: { steps } }]);
  const offset = exportPlan([end, d]).keys('stroke-dashoffset');
  const jump = 1000 / steps;
  expect(at(offset, jump - 1)).toBeCloseTo(-0.25, 7);
  expect(at(offset, jump + 1)).toBeCloseTo(-25 / (100 + 100 / steps), 7);
});

it('keeps the trim easing over the still part of a morph', () => {
  const node: SvgPathNode = { ...path, stroke: { ...path.stroke!, trim: { pace: 'anchor' } } };
  const d = track('d', [{ t: 0, value: 'M0 0L50 0L100 0' }, { t: 500, value: 'M0 0L50 0L100 0' }, { t: 1000, value: 'M0 0L50 0L200 0' }]);
  const easing = 'easeInQuad';
  const end = track('trim.end', [{ t: 0, value: 0.1 }, { t: 500, value: 0.4, easing }]);
  const dash = at(exportPlan([end, d], node).keys('stroke-dasharray'), 250) as number[];
  expect(dash[0]).toBeCloseTo(0.1 + 0.3 * resolveKeyEasing(easing)(0.5), 6);
});

it.each([
  [[{ t: 500, value: 'M0 0L100 0' }, { t: 500, value: 'M0 0L200 0' }]],
  [[{ t: 1000, value: 'M0 0L100 0L200 0' }]],
])('keeps the resting length when the path changes shape at 500 ms', (keys) => {
  const d = track('d', [{ t: 0, value: 'M0 0L100 0' }, ...keys]);
  const offset = exportPlan([end, d]).keys('stroke-dashoffset');
  expect(at(offset, 499)).toBeCloseTo(-0.25, 7);
  expect(at(offset, 501)).toBeCloseTo(-0.125, 7);
});

it('measures a cut morph at the shape reached by the end of the pass', () => {
  const d = track('d', [{ t: 0, value: 'M0 0L100 0' }, { t: 2000, value: 'M0 0L200 0' }]);
  const output = exportPlan([end, d]);
  expect(pathLengthTable(pathFromD(String(output.keys('d').at(-1)?.value))).total).toBeCloseTo(150);
  expect(at(output.keys('stroke-dashoffset'), 1000)).toBeCloseTo(-25 / 150);
});
