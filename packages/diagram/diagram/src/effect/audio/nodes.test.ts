import * as audio from '@weasel-js/audio';
import { createFakeAudioContext } from '@weasel-js/audio/testing/fakeAudioContext';
import { describe, expect, it, vi } from 'vitest';
import { audioStageNodes, type AudioSources } from './nodes';
import { AUDIO_STAGE_TYPES } from './stageTypes';

vi.mock('@weasel-js/audio', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@weasel-js/audio')>();
  return { ...actual, createReverbNode: vi.fn(actual.createReverbNode) };
});

const setup = () => createFakeAudioContext() as never as BaseAudioContext & ReturnType<typeof createFakeAudioContext>;

const defaults = (type: string): Record<string, unknown> =>
  Object.fromEntries(
    (AUDIO_STAGE_TYPES.find((t) => t.type === type)?.params ?? []).map((p) => [p.id, p.control?.value]),
  );

describe('audio stage types', () => {
  it('names every type audio.* and has a node for each but the output', () => {
    for (const t of AUDIO_STAGE_TYPES) {
      expect(t.type.startsWith('audio.')).toBe(true);
      expect(t.type in audioStageNodes).toBe(t.type !== 'audio.output');
    }
  });

  it('gives every param an id, and every port type audio', () => {
    for (const t of AUDIO_STAGE_TYPES) {
      for (const p of t.params ?? []) expect(p.id).toBeTruthy();
      for (const p of [...(t.inputs ?? []), ...(t.outputs ?? [])]) expect(p.type).toBe('audio');
    }
  });

  it('exposes every level as a param of the def build returns', () => {
    const ctx = setup();
    const sources: AudioSources = { audio: ctx.createBuffer(1, 8, 8000) as never };
    for (const [type, node] of Object.entries(audioStageNodes)) {
      const values = defaults(type);
      const settings = node.settings(values, sources);
      const levels = Object.fromEntries(node.levels.map((id) => [id, values[id] as number]));
      const def = node.build(ctx, settings, levels);
      for (const id of node.levels) expect(Object.keys(def.params), `${type} ${id}`).toContain(id);
    }
  });
});

describe('settings', () => {
  it('keeps the oscillator wave and leaves frequency to its level', () => {
    expect(audioStageNodes['audio.oscillator']!.settings({ wave: 'square', frequency: 220 }, {})).toEqual({ wave: 'square' });
  });

  it('gives a missing discrete setting its stage type\'s default', () => {
    expect(audioStageNodes['audio.noise']!.settings({}, {})).toEqual({ color: 'white' });
    expect(audioStageNodes['audio.oscillator']!.settings({}, {})).toEqual({ wave: 'sine' });
  });

  it('fails a stage in settings on a discrete setting its factory would refuse', () => {
    expect(() => audioStageNodes['audio.noise']!.settings({ color: 'blue' }, {})).toThrow(/not a noise color/);
    expect(() => audioStageNodes['audio.oscillator']!.settings({ wave: 'wobble' }, {})).toThrow(/not a wave/);
    expect(() => audioStageNodes['audio.filter']!.settings({ type: 'sideways' }, {})).toThrow(/not a filter type/);
  });

  it('fails an oscillator stage given partials, which its graph node cannot play', () => {
    const partials = { partials: [{ ratio: 1 }, { ratio: 2.7 }] };
    expect(() => audioStageNodes['audio.oscillator']!.settings({ wave: partials }, {})).toThrow(/not partials/);
  });

  it('fails a file stage that has no source audio', () => {
    expect(() => audioStageNodes['audio.file']!.settings({}, {})).toThrow(/no source audio/);
  });

  it('returns the file buffer as a setting', () => {
    const buffer = setup().createBuffer(1, 8, 8000) as never as AudioBuffer;
    expect(audioStageNodes['audio.file']!.settings({}, { audio: buffer })).toEqual({ buffer });
  });

  it('keeps reverb seconds as a setting and hands createReverbNode seconds and mix', () => {
    const node = audioStageNodes['audio.reverb']!;
    expect(node.settings({ seconds: 3, mix: 0.3 }, {})).toEqual({ seconds: 3 });
    const ctx = setup();
    node.build(ctx, { seconds: 3 }, { mix: 0.3 });
    expect(audio.createReverbNode).toHaveBeenCalledWith(ctx, { seconds: 3, mix: 0.3 });
  });

  it('reads reverb seconds given as text as a number, and fails the stage on text that is none', () => {
    const node = audioStageNodes['audio.reverb']!;
    expect(node.settings({ seconds: '2.5' }, {})).toEqual({ seconds: 2.5 });
    expect(() => node.settings({ seconds: '2 s' }, {})).toThrow('seconds is not a number: "2 s"');
  });
});

describe('audio.delay', () => {
  const delay = audioStageNodes['audio.delay']!;
  const built = (time: number) => {
    const levels = { time, feedback: 0.4, mix: 0.5 };
    return delay.build(setup(), delay.settings({ time }, {}), levels);
  };

  it('is rebuilt, not set, for a time past its stage type\'s longest', () => {
    expect(delay.settings({ time: 300 }, {})).not.toEqual(delay.settings({ time: 5000 }, {}));
    expect(() => built(5000).params.time!(5000, 0)).not.toThrow();
  });
});
