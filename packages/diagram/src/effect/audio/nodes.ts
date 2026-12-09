import { getOwn } from '@weasel-js/registry';
import {
  checkFilterType, checkNoiseColor, checkOscillatorWave,
  createCompressorNode, createFileSourceNode, createGainNode, createMixNode, createNoiseNode, createOscillatorNode,
  createPanNode, createDelayNode, createFilterNode, createReverbNode, type GraphNodeDef,
} from '@weasel-js/audio';
import { AUDIO_STAGE_TYPES } from './stageTypes';

/** What a run supplies to its source stages. */
export interface AudioSources { audio?: AudioBuffer }

/** How one stage type becomes a graph node: its settings, its levels, and the node it builds. */
export interface AudioStageNode {
  /** The stage's discrete settings, from its param values and the run's sources. Throws to fail the stage. */
  settings(params: Readonly<Record<string, unknown>>, sources: AudioSources): Readonly<Record<string, unknown>>;
  /** The ids of its numeric params, each a `params` key of the def `build` returns. */
  levels: readonly string[];
  /** What each level plays at when the stage's params leave it out; one left out here gets the factory's own default. */
  levelDefaults?: Readonly<Record<string, number>>;
  build(ctx: BaseAudioContext, settings: Readonly<Record<string, unknown>>, levels: Readonly<Record<string, number>>): GraphNodeDef;
  /** The numeric settings that size what a built node can take, as a delay's longest time does: an edit asking
   *  for no more than the node was built with keeps the node, and its levels are written to it. */
  capacities?: readonly string[];
}
/** The graph node of each stage type, by `type`. */
export type AudioStageNodes = Readonly<Record<string, AudioStageNode>>;

/** A finite number given as one, or as text that is one; anything else given throws, failing the stage. */
export function givenNumber(id: string, given: unknown): number | undefined {
  if (given === undefined) return undefined;
  const n = typeof given === 'number' ? given : typeof given === 'string' && given.trim() !== '' ? Number(given) : NaN;
  if (!Number.isFinite(n)) throw new Error(`${id} is not a number: ${typeof given === 'number' ? given : JSON.stringify(given)}`);
  return n;
}

/** How a setting is read from its param value: checked as is, or parsed as a number. */
type SettingRead = ((value: never) => void) | 'number';

/** The value `type`'s param `id` starts at. */
const defaultOf = (type: string, id: string): unknown =>
  AUDIO_STAGE_TYPES.find((t) => t.type === type)?.params?.find((p) => p.id === id)?.control?.value;

const levelDefaultsOf = (type: string, levels: readonly string[]): Record<string, number> =>
  Object.fromEntries(levels.flatMap((id) => {
    const value = defaultOf(type, id);
    return typeof value === 'number' ? [[id, value]] : [];
  }));

/**
 * A node whose settings and levels are the named param values, each its stage type's default when missing,
 * and each setting held to its check, so a value the factory would refuse fails the stage in `settings`. The factory
 * takes the settings with the levels as one options bag.
 */
const node = (
  type: string, settingIds: Readonly<Record<string, SettingRead>>, levels: readonly string[],
  make: (ctx: BaseAudioContext, opts: never) => GraphNodeDef,
): AudioStageNode => ({
  settings: (params) => Object.fromEntries(Object.entries(settingIds).flatMap(([id, check]) => {
    const given = getOwn(params, id) ?? defaultOf(type, id);
    const value = check === 'number' ? givenNumber(id, given) : given;
    if (value === undefined) return [];
    if (typeof check === 'function') check(value as never);
    return [[id, value]];
  })),
  levels,
  levelDefaults: levelDefaultsOf(type, levels),
  build: (ctx, settings, levels) => make(ctx, { ...settings, ...levels } as never),
});

const delayNode = node('audio.delay', {}, ['time', 'feedback', 'mix'], createDelayNode);
const delayTime = AUDIO_STAGE_TYPES.find((t) => t.type === 'audio.delay')?.params?.find((p) => p.id === 'time')?.control;
const DELAY_LONGEST = delayTime?.kind === 'number' ? delayTime.max ?? 0 : 0;

/** A delay whose longest time covers its stage type's range, and its `time` past that: a time edited past
 *  the longest a built node takes rebuilds the node, and one within it is set. */
const audioDelay: AudioStageNode = {
  ...delayNode,
  capacities: ['maxTime'],
  settings: (params, sources) => {
    const time = givenNumber('time', getOwn(params, 'time')) ?? delayNode.levelDefaults!.time ?? 0;
    return { ...delayNode.settings(params, sources), maxTime: Math.max(DELAY_LONGEST, time) };
  },
};

/** The graph node each stage type builds; `audio.output` has none. */
export const audioStageNodes: AudioStageNodes = {
  'audio.file': {
    settings: (_params, sources) => {
      if (!sources.audio) throw new Error('no source audio');
      return { buffer: sources.audio };
    },
    levels: [],
    build: (ctx, settings) => createFileSourceNode(ctx, { buffer: settings.buffer as AudioBuffer, loop: true }),
  },
  'audio.oscillator': node('audio.oscillator', { wave: checkOscillatorWave }, ['frequency'], createOscillatorNode),
  'audio.noise': node('audio.noise', { color: checkNoiseColor }, [], createNoiseNode),
  'audio.gain': node('audio.gain', {}, ['gain'], createGainNode),
  'audio.pan': node('audio.pan', {}, ['pan'], createPanNode),
  'audio.filter': node('audio.filter', { type: checkFilterType }, ['frequency', 'Q'], createFilterNode),
  'audio.delay': audioDelay,
  'audio.reverb': node('audio.reverb', { seconds: 'number' }, ['mix'], createReverbNode),
  'audio.compressor': node('audio.compressor', {}, ['threshold', 'ratio'], createCompressorNode),
  'audio.mix': {
    settings: () => ({}),
    levels: ['a', 'b'],
    levelDefaults: levelDefaultsOf('audio.mix', ['a', 'b']),
    build: (ctx, _settings, levels) => {
      const def = createMixNode(ctx, { inputs: ['a', 'b'] });
      for (const id of ['a', 'b'] as const) if (levels[id] !== undefined) def.params[id]!(levels[id], 0);
      return def;
    },
  },
};
