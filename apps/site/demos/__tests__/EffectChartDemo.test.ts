import { describe, expect, it } from 'vitest';
import { checkPipeline, shownPorts } from '@weasel-js/diagram/effect';
import { PIPELINE } from '../EffectChartDemo';
import { PAINTERS } from '../effectChartPictures';

describe('EffectChartDemo', () => {
  it('draws a pipeline with no problems', () => {
    expect(checkPipeline(PIPELINE)).toEqual([]);
  });

  it('has a way to draw every preview slot, and no slot the chart lacks', () => {
    const slots = PIPELINE.stages.flatMap((stage) => shownPorts(stage).map((p) => `${stage.id}/${p.id}`));
    expect(Object.keys(PAINTERS).sort()).toEqual(slots.sort());
  });

  it('puts the oscillator\'s current-value dot on its trace, at now', () => {
    const points: [number, number][] = [];
    let dot: [number, number] | null = null;
    const ctx = {
      canvas: { width: 128, height: 64 },
      fillRect() {}, beginPath() {}, stroke() {}, fill() {},
      lineTo: (x: number, y: number) => { points.push([x, y]); },
      arc: (x: number, y: number) => { dot = [x, y]; },
    };
    // Mid-rise, where the trace is steepest and a dot off its time shows most.
    PAINTERS['osc/value']!(ctx as never, { t: 0, high: false }, () => { throw new Error('reads nothing'); }, () => { throw new Error('needs no spare'); });
    expect(dot).toEqual(points.at(-1));
  });
});
