import { describe, expect, it } from 'vitest';
import type { EffectPipeline, EffectStage, EffectWire } from '../types';
import { audioStageNodes } from './nodes';
import { livePlan } from './plan';
import { AUDIO_STAGE_TYPES } from './stageTypes';

const stage = (id: string, type: string, extra: Partial<EffectStage> = {}): EffectStage => {
  const t = AUDIO_STAGE_TYPES.find((x) => x.type === type)!;
  return { id, title: id, type, inputs: t.inputs, outputs: t.outputs, params: t.params, ...extra };
};
const wire = (from: string, to: string, port = 'in'): EffectWire => ({ from: { stage: from, port: 'out' }, to: { stage: to, port } });
const plan = (stages: EffectStage[], wires: EffectWire[], sources = {}) =>
  livePlan({ stages, wires }, audioStageNodes, sources);

describe('livePlan', () => {
  it('plans oscillator to gain to output', () => {
    const p = plan(
      [stage('osc', 'audio.oscillator'), stage('gain', 'audio.gain'), stage('out', 'audio.output')],
      [wire('osc', 'gain'), wire('gain', 'out')],
    );
    expect(Object.keys(p.nodes).sort()).toEqual(['gain', 'osc']);
    expect(p.nodes.osc).toEqual({ type: 'audio.oscillator', settings: { wave: 'sine' }, levels: { frequency: 440 } });
    expect(p.edges).toHaveLength(2);
    expect(p.edges).toEqual(expect.arrayContaining([
      { from: 'osc', to: { node: 'gain', port: 'in' } },
      { from: 'gain', to: { output: true } },
    ]));
  });

  it('plays a level its params leave out at the stage type\'s default', () => {
    const p = plan([stage('d', 'audio.delay', { params: [] }), stage('osc', 'audio.oscillator'), stage('out', 'audio.output')],
      [wire('osc', 'd'), wire('d', 'out')]);
    expect(p.nodes.d!.levels).toEqual({ time: 300, feedback: 0.4, mix: 0.5 });
  });

  it('plays no wire from a port its stage lacks or from an input, nor one into a port the output lacks', () => {
    const p = plan(
      [stage('osc', 'audio.oscillator'), stage('gain', 'audio.gain'), stage('out', 'audio.output')],
      [
        { from: { stage: 'osc', port: 'bogus' }, to: { stage: 'gain', port: 'in' } },
        { from: { stage: 'gain', port: 'in' }, to: { stage: 'out', port: 'in' } },
        { from: { stage: 'osc', port: 'out' }, to: { stage: 'out', port: 'nope' } },
      ],
    );
    expect(p.edges).toEqual([]);
  });

  it('plays a level given as text as the number it spells, and fails a stage whose level text is none', () => {
    const level = (value: string) => plan(
      [stage('osc', 'audio.oscillator'), stage('g', 'audio.gain', { params: [{ id: 'gain', label: 'gain', value }] })],
      [wire('osc', 'g')],
    );
    expect(level('0.2').nodes.g!.levels).toEqual({ gain: 0.2 });
    const bad = level('loud');
    expect(bad.nodes.g).toBeUndefined();
    expect(bad.errors.g).toBe('gain is not a number: "loud"');
  });

  it('judges a feedback loop only over the wires it plays', () => {
    const p = plan(
      [stage('osc', 'audio.oscillator'), stage('gain', 'audio.gain'), stage('out', 'audio.output')],
      [wire('osc', 'gain'), wire('gain', 'out'), wire('gain', 'osc', 'nope')],
    );
    expect(p.errors).toEqual({});
    expect(Object.keys(p.nodes).sort()).toEqual(['gain', 'osc']);
    expect(p.edges).toHaveLength(2);
  });

  it('plans a stage whose id is __proto__ as its own node', () => {
    const p = plan([stage('__proto__', 'audio.oscillator'), stage('out', 'audio.output')], [wire('__proto__', 'out')]);
    expect(Object.getPrototypeOf(p.nodes)).toBe(Object.prototype);
    expect(Object.keys(p.nodes)).toEqual(['__proto__']);
  });

  it('keeps every wire into one input so they sum', () => {
    const p = plan(
      [stage('a', 'audio.oscillator'), stage('b', 'audio.oscillator'), stage('gain', 'audio.gain')],
      [wire('a', 'gain'), wire('b', 'gain')],
    );
    expect(p.edges).toEqual([
      { from: 'a', to: { node: 'gain', port: 'in' } },
      { from: 'b', to: { node: 'gain', port: 'in' } },
    ]);
  });

  it('fails a stage with more than one wire into an input that takes one', () => {
    const nodes = { ...audioStageNodes, one: audioStageNodes['audio.gain']! };
    const p = livePlan({
      stages: [
        stage('a', 'audio.oscillator'), stage('b', 'audio.oscillator'),
        { id: 'fx', title: 'fx', type: 'one', inputs: [{ id: 'in', type: 'audio' }], outputs: [{ id: 'out', type: 'audio' }] },
      ],
      wires: [wire('a', 'fx'), wire('b', 'fx')],
    }, nodes, {});
    expect(p.errors).toEqual({ fx: 'input "in" takes one wire, and more play into it' });
    expect(p.nodes.fx).toBeUndefined();
    expect(p.edges).toEqual([]);
  });

  it('leaves out a file with no audio, and what only it feeds', () => {
    const p = plan([stage('file', 'audio.file'), stage('gain', 'audio.gain')], [wire('file', 'gain')]);
    expect(p.errors).toEqual({ file: 'no source audio' });
    expect(p.nodes.file).toBeUndefined();
    expect(p.nodes.gain).toBeUndefined();
    expect(p.edges).toEqual([]);
  });

  it('carries an edge across a bypassed stage whose ports are typed other than audio', () => {
    const sig = (id: string) => [{ id, type: 'signal' }];
    const nodes = { ...audioStageNodes, src: audioStageNodes['audio.oscillator']!, thru: audioStageNodes['audio.gain']! };
    const p = livePlan({
      stages: [
        { id: 'osc', title: 'osc', type: 'src', outputs: sig('out') },
        { id: 'mid', title: 'mid', type: 'thru', inputs: sig('in'), outputs: sig('out'), bypassed: true },
        { id: 'gain', title: 'gain', type: 'thru', inputs: sig('in'), outputs: [{ id: 'out', type: 'audio' }] },
        stage('out', 'audio.output'),
      ],
      wires: [wire('osc', 'mid'), wire('mid', 'gain'), wire('gain', 'out')],
    }, nodes, {});
    expect(p.edges).toContainEqual({ from: 'osc', to: { node: 'gain', port: 'in' } });
  });

  it('plays no wire joining ports of different types, nor judges a loop over one', () => {
    const nodes = { ...audioStageNodes, src: audioStageNodes['audio.oscillator']!, thru: audioStageNodes['audio.gain']! };
    const p = livePlan({
      stages: [
        { id: 'sig', title: 'sig', type: 'src', outputs: [{ id: 'out', type: 'signal' }] },
        stage('osc', 'audio.oscillator'),
        { id: 'a', title: 'a', type: 'thru', inputs: [{ id: 'in', type: 'audio' }, { id: 'ctl', type: 'signal' }], outputs: [{ id: 'out', type: 'audio' }] },
        stage('b', 'audio.gain'),
      ],
      wires: [wire('sig', 'b'), wire('osc', 'a'), wire('a', 'b'), wire('b', 'a', 'ctl')],
    }, nodes, {});
    expect(p.errors).toEqual({});
    expect(p.edges).toEqual([
      { from: 'a', to: { node: 'b', port: 'in' } },
      { from: 'osc', to: { node: 'a', port: 'in' } },
    ]);
  });

  it('carries a bypassed mix on through the input that is fed', () => {
    const p = plan(
      [stage('osc', 'audio.oscillator'), stage('mix', 'audio.mix', { bypassed: true }), stage('out', 'audio.output')],
      [wire('osc', 'mix', 'b'), wire('mix', 'out')],
    );
    expect(p.edges).toEqual([{ from: 'osc', to: { output: true } }]);
  });

  it('carries an edge across a bypassed stage', () => {
    const p = plan(
      [stage('osc', 'audio.oscillator'), stage('filter', 'audio.filter', { bypassed: true }), stage('out', 'audio.output')],
      [wire('osc', 'filter'), wire('filter', 'out')],
    );
    expect(p.edges).toEqual([{ from: 'osc', to: { output: true } }]);
    expect(p.nodes.filter).toBeUndefined();
  });

  it('leaves out both stages of a feedback loop', () => {
    const p = plan(
      [stage('gain', 'audio.gain'), stage('delay', 'audio.delay')],
      [wire('gain', 'delay'), wire('delay', 'gain')],
    );
    expect(p.errors).toEqual({ gain: 'on a feedback loop', delay: 'on a feedback loop' });
    expect(p.nodes).toEqual({});
    expect(p.edges).toEqual([]);
  });

  it('keeps planning the rest beside a feedback loop', () => {
    const p = plan(
      [stage('osc', 'audio.oscillator'), stage('out', 'audio.output'), stage('gain', 'audio.gain'), stage('delay', 'audio.delay')],
      [wire('osc', 'out'), wire('gain', 'delay'), wire('delay', 'gain')],
    );
    expect(Object.keys(p.nodes)).toEqual(['osc']);
    expect(p.edges).toEqual([{ from: 'osc', to: { output: true } }]);
    expect(p.errors).toEqual({ gain: 'on a feedback loop', delay: 'on a feedback loop' });
  });

  it('ignores an image stage', () => {
    const pipeline: EffectPipeline = {
      stages: [stage('osc', 'audio.oscillator'), { id: 'blur', title: 'Blur', type: 'blur' }, stage('out', 'audio.output')],
      wires: [wire('osc', 'out')],
    };
    const p = livePlan(pipeline, audioStageNodes, {});
    expect(Object.keys(p.nodes)).toEqual(['osc']);
    expect(p.errors).toEqual({});
  });

  describe('across bypassed stages, by the nodes that sound', () => {
    const one = (id: string): EffectStage =>
      ({ id, title: id, type: 'one', inputs: [{ id: 'in', type: 'audio' }], outputs: [{ id: 'out', type: 'audio' }] });
    const nodes = { ...audioStageNodes, one: audioStageNodes['audio.gain']! };
    const bypassed = { bypassed: true };

    it('passes a mix through its next input that sounds when the first is fed only by a bypassed source', () => {
      const p = plan(
        [stage('a', 'audio.oscillator', bypassed), stage('b', 'audio.oscillator'), stage('mix', 'audio.mix', bypassed), stage('out', 'audio.output')],
        [wire('a', 'mix', 'a'), wire('b', 'mix', 'b'), wire('mix', 'out')],
      );
      expect(p.edges).toEqual([{ from: 'b', to: { output: true } }]);
    });

    it('passes a mix through its next input when its first one\'s feeder is a bypassed stage a bypassed source feeds', () => {
      const p = plan(
        [
          stage('a', 'audio.oscillator', bypassed), stage('f', 'audio.filter', bypassed), stage('b', 'audio.oscillator'),
          stage('mix', 'audio.mix', bypassed), stage('out', 'audio.output'),
        ],
        [wire('a', 'f'), wire('f', 'mix', 'a'), wire('b', 'mix', 'b'), wire('mix', 'out')],
      );
      expect(p.edges).toEqual([{ from: 'b', to: { output: true } }]);
      expect(p.nodes.f).toBeUndefined();
    });

    it('lets a single-wire input take one sounding source beside a bypassed one', () => {
      const p = livePlan({
        stages: [stage('a', 'audio.oscillator'), stage('b', 'audio.oscillator', bypassed), one('fx')],
        wires: [wire('a', 'fx'), wire('b', 'fx')],
      }, nodes, {});
      expect(p.errors).toEqual({});
      expect(p.edges).toEqual([{ from: 'a', to: { node: 'fx', port: 'in' } }]);
    });

    it('fails a single-wire input that a bypassed mix carries two sources into', () => {
      const p = livePlan({
        stages: [stage('a', 'audio.oscillator'), stage('b', 'audio.oscillator'), stage('mix', 'audio.mix', bypassed), one('fx')],
        wires: [wire('a', 'mix', 'a'), wire('b', 'mix', 'a'), wire('mix', 'fx')],
      }, nodes, {});
      expect(p.errors).toEqual({ fx: 'input "in" takes one wire, and more play into it' });
      expect(p.nodes.fx).toBeUndefined();
      expect(p.edges).toEqual([]);
    });

    it('sends each output of a bypassed stage its first input of that output\'s type', () => {
      const thru = audioStageNodes['audio.gain']!;
      const p = livePlan({
        stages: [
          stage('tone', 'audio.oscillator'),
          { id: 'ctl', title: 'ctl', type: 'src', outputs: [{ id: 'out', type: 'signal' }] },
          {
            id: 'dual', title: 'dual', type: 'thru', bypassed: true,
            inputs: [{ id: 'in', type: 'audio' }, { id: 'sig', type: 'signal' }],
            outputs: [{ id: 'out', type: 'audio' }, { id: 'sigOut', type: 'signal' }],
          },
          { id: 'listen', title: 'listen', type: 'thru', inputs: [{ id: 'in', type: 'signal' }], outputs: [{ id: 'out', type: 'audio' }] },
        ],
        wires: [
          wire('tone', 'dual'),
          { from: { stage: 'ctl', port: 'out' }, to: { stage: 'dual', port: 'sig' } },
          { from: { stage: 'dual', port: 'sigOut' }, to: { stage: 'listen', port: 'in' } },
        ],
      }, { ...audioStageNodes, src: audioStageNodes['audio.oscillator']!, thru }, {});
      expect(p.edges).toEqual([{ from: 'ctl', to: { node: 'listen', port: 'in' } }]);
    });

    it('carries nothing out of a bypassed stage\'s output whose type no fed input has', () => {
      const p = livePlan({
        stages: [
          stage('tone', 'audio.oscillator'),
          { id: 'conv', title: 'conv', type: 'thru', bypassed: true, inputs: [{ id: 'in', type: 'audio' }], outputs: [{ id: 'out', type: 'signal' }] },
          { id: 'listen', title: 'listen', type: 'thru', inputs: [{ id: 'in', type: 'signal' }], outputs: [{ id: 'out', type: 'audio' }] },
        ],
        wires: [wire('tone', 'conv'), wire('conv', 'listen')],
      }, { ...audioStageNodes, thru: audioStageNodes['audio.gain']! }, {});
      expect(p.edges).toEqual([]);
      expect(p.nodes.listen).toBeUndefined();
    });
  });
});
