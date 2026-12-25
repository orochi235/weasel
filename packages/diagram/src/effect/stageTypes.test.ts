import { describe, expect, it } from 'vitest';
import { formatParam, stageFromType, type EffectStageType } from './stageTypes';
import type { EffectStage } from './types';

const blur: EffectStageType = {
  type: 'blur',
  title: 'Blur',
  inputs: [{ id: 'image', type: 'image' }],
  outputs: [{ id: 'out', type: 'image' }],
  params: [{ id: 'r', label: 'radius', value: '6.0 px', control: { kind: 'number', value: 6, unit: 'px' } }],
};

describe('stageFromType', () => {
  it('copies ports and params and tags the type', () => {
    const s = stageFromType(blur, 'blur-2');
    expect(s).toEqual({ ...blur, id: 'blur-2' });
    expect(s.inputs).not.toBe(blur.inputs);
    expect(s.params![0]!.control).not.toBe(blur.params![0]!.control);
  });

  it('copies a decision\'s split, so its cuts and its threshold symbol come with it', () => {
    const loudness: EffectStageType = {
      type: 'loudness', title: 'Loudness', kind: 'decision',
      inputs: [{ id: 'level', type: 'number' }],
      outputs: [{ id: 'quiet', type: 'audio' }, { id: 'loud', type: 'audio' }],
      split: { input: 'level', at: [-18] },
    };
    const s = stageFromType(loudness, 'loud-2');
    expect(s.split).toEqual({ input: 'level', at: [-18] });
    expect(s.split!.at).not.toBe(loudness.split!.at);
  });
});

describe('formatParam', () => {
  it('formats each control', () => {
    expect(formatParam({ kind: 'number', value: 6, unit: 'px' })).toBe('6.0 px');
    expect(formatParam({ kind: 'number', value: 2 })).toBe('2.0');
    expect(formatParam({ kind: 'number', value: 0.04, step: 0.01 })).toBe('0.04');
    expect(formatParam({ kind: 'number', value: 3, step: 1 })).toBe('3');
    expect(formatParam({ kind: 'number', value: 0.5, step: 0.25 })).toBe('0.50');
    expect(formatParam({ kind: 'number', value: 3e-7, step: 1.5e-7 })).toBe('0.00000030');
    expect(formatParam({ kind: 'number', value: -0.02 })).toBe('0.0');
    expect(formatParam({ kind: 'number', value: -0.5 })).toBe('-0.5');
    expect(formatParam({ kind: 'enum', value: 'a', options: [{ value: 'a', label: 'Alpha' }] })).toBe('Alpha');
    expect(formatParam({ kind: 'enum', value: 'b', options: [{ value: 'a' }] })).toBe('b');
    expect(formatParam({ kind: 'boolean', value: true })).toBe('on');
    expect(formatParam({ kind: 'boolean', value: false })).toBe('off');
    expect(formatParam({ kind: 'string', value: 'hi' })).toBe('hi');
  });
});

describe('many', () => {
  it('is an input\'s alone: an output declaring it does not type', () => {
    const mixer: EffectStage = {
      id: 'mix', title: 'Mix',
      inputs: [{ id: 'in', type: 'image', many: true }],
      // @ts-expect-error -- how many wires an output feeds is never limited
      outputs: [{ id: 'out', type: 'image', many: true }],
    };
    const entry: EffectStageType = {
      type: 'mix', title: 'Mix',
      inputs: [{ id: 'in', type: 'image', many: true }],
      // @ts-expect-error -- as on a stage
      outputs: [{ id: 'out', type: 'image', many: true }],
    };
    expect([mixer.inputs![0]!.many, entry.inputs![0]!.many]).toEqual([true, true]);
  });
});
