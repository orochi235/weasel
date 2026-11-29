import { createAudioEngine, type AudioEngine } from '@weasel-js/audio';
import type { EffectPipeline, EffectRun } from '@weasel-js/diagram/effect';
import {
  AUDIO_STAGE_TYPES, createLiveAudioRunner, useFollowAudioRunner,
  type AudioPreview, type AudioSources, type LiveAudioRunner,
} from '@weasel-js/diagram/effect-audio';
import { pickFile } from '@weasel-js/editor';
import { useLatest, useLatestOnly, useStableByContent } from '@weasel-js/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const AUDIO_TYPES = new Set(AUDIO_STAGE_TYPES.map((t) => t.type));

/** `pipeline` as its image stages and its audio stages, each with the wires between its own stages and
 *  the pipeline's types. Clusters stay out: no runner reads them. */
export function splitDomains(pipeline: EffectPipeline): { image: EffectPipeline; audio: EffectPipeline } {
  const half = (audio: boolean): EffectPipeline => {
    const stages = pipeline.stages.filter((s) => (s.type !== undefined && AUDIO_TYPES.has(s.type)) === audio);
    const ids = new Set(stages.map((s) => s.id));
    const wires = pipeline.wires.filter((w) => ids.has(w.from.stage) && ids.has(w.to.stage));
    return { stages, wires, ...(pipeline.types !== undefined ? { types: pipeline.types } : {}) };
  };
  return { image: half(false), audio: half(true) };
}

const sameItems = <T>(a: readonly T[], b: readonly T[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Whether two halves hold the same stages, wires and types, each by identity. */
export const sameHalf = (a: EffectPipeline, b: EffectPipeline): boolean =>
  a.types === b.types && sameItems(a.stages, b.stages) && sameItems(a.wires, b.wires);

/** `splitDomains(pipeline)`, each half keeping its identity across renders until an edit reaches it. */
export function useDomains(pipeline: EffectPipeline): { image: EffectPipeline; audio: EffectPipeline } {
  const split = useMemo(() => splitDomains(pipeline), [pipeline]);
  const image = useStableByContent(split.image, sameHalf);
  const audio = useStableByContent(split.audio, sameHalf);
  return useMemo(() => ({ image, audio }), [image, audio]);
}

const hasStages = (run: EffectRun | undefined): run is EffectRun => run !== undefined && Object.keys(run.stages).length > 0;

/** One run holding the stages of both, on the stage either is stepped to; undefined when neither has any. */
export function mergeRuns(a: EffectRun | undefined, b: EffectRun | undefined): EffectRun | undefined {
  if (!hasStages(b)) return a;
  if (!hasStages(a)) return b;
  const at = a.at ?? b.at;
  return { stages: { ...a.stages, ...b.stages }, ...(at !== undefined ? { at } : {}) };
}

/** What pipeline mode plays its audio stages with. */
export interface PipelineAudio {
  run: EffectRun | undefined;
  /** Null until `wake` or `chooseSource` first makes it. */
  runner: LiveAudioRunner | null;
  /** The runner, making it and its engine on the first call. */
  wake(): LiveAudioRunner;
  /** Asks for an audio file and decodes it as the File stages' source. */
  chooseSource(): Promise<void>;
}

interface Live { engine: AudioEngine; runner: LiveAudioRunner }

/**
 * Plays the audio pipeline `pipeline` through an engine made on the first `wake` or `chooseSource`,
 * never on mount, and disposed with the component. Until then the run carries the plan's errors, so a
 * File stage says it has no source audio from the start.
 */
export function usePipelineAudio(pipeline: EffectPipeline, previews: AudioPreview): PipelineAudio {
  const [sources, setSources] = useState<AudioSources>({});
  const [live, setLive] = useState<Live | null>(null);
  const current = useRef<Live | null>(null);
  const latest = useLatest({ pipeline, sources });
  // A file picked after the component went must not make an engine its cleanup has already passed.
  const mounted = useRef(false);

  const awake = useCallback((): Live => {
    if (current.current !== null) return current.current;
    const engine = createAudioEngine();
    const made = { engine, runner: createLiveAudioRunner({ engine, ...latest.current }) };
    current.current = made;
    setLive(made);
    return made;
  }, [latest]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      current.current?.runner.dispose();
      current.current?.engine.dispose();
      current.current = null;
    };
  }, []);

  const runner = live?.runner ?? null;
  const { run } = useFollowAudioRunner(runner, { pipeline, sources, previews });

  // A long file still decoding when a later one is picked, or when the component goes, neither
  // replaces the source nor reports a failure: unmounting drops `picks`, so `current()` is false.
  const picks = useLatestOnly();
  const chooseSource = useCallback(async () => {
    const file = await pickFile('audio/*');
    if (file === null || !mounted.current) return;
    const current = picks.take();
    const { engine } = awake();
    let audio: AudioBuffer;
    try {
      const bytes = await file.arrayBuffer();
      if (!current()) return;
      audio = await engine.context.decodeAudioData(bytes);
    } catch (err) {
      if (!current()) return;
      throw err;
    }
    if (current()) setSources({ audio });
  }, [awake, picks]);
  const wake = useCallback(() => awake().runner, [awake]);

  return { run, runner, wake, chooseSource };
}
