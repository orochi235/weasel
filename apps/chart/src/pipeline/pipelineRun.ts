import { useCommand } from '@weasel-js/routing/react';
import {
  imageEvaluators, imageValueKinds, testCard, useEffectRunner,
  type EffectPipeline, type EffectRun, type EffectRunner, type RunRowOptions,
} from '@weasel-js/diagram/effect';
import { pickFile, menuRun, type MenuRuns } from '@weasel-js/editor';
import { useLatestOnly } from '@weasel-js/react';
import type { Latest } from '@weasel-js/registry';
import { pref } from '@weasel-js/prefs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { can } from '../menuBar';
import { useChartPref } from '../prefs';
import { mergeRuns, useDomains, usePipelineAudio } from './pipelineAudio';
import { reportFailure } from '../reportFailure';

export const RUN_ACTIONS = {
  run: 'pipeline.run', step: 'pipeline.step', play: 'pipeline.play', pause: 'pipeline.pause', reset: 'pipeline.reset',
  source: 'pipeline.source', audioSource: 'pipeline.audioSource',
  showValues: 'pipeline.showValues', showPreviews: 'pipeline.showPreviews', showSpectrum: 'pipeline.showSpectrum',
} as const;

/** Pipeline mode's Run menu. */
export const RUN_MENU: MenuRuns = {
  once: menuRun({ run: RUN_ACTIONS.run, step: RUN_ACTIONS.step }),
  play: menuRun({ play: RUN_ACTIONS.play, pause: RUN_ACTIONS.pause, reset: RUN_ACTIONS.reset }),
  source: menuRun({ source: RUN_ACTIONS.source, audioSource: RUN_ACTIONS.audioSource }),
};

/** The View menu's run rows: Show Values, Show Previews and Show Spectrum. */
export const SHOW_MENU: MenuRuns = {
  show: pref.group('', {
    values: pref.action(RUN_ACTIONS.showValues),
    previews: pref.action(RUN_ACTIONS.showPreviews),
    spectrum: pref.action(RUN_ACTIONS.showSpectrum),
  }),
};

/** The side of a test card sources start from. */
const CARD_SIZE = 256;

/** What pipeline mode draws a run with: the run, and the look options that keep rows for it. */
export interface PipelineRun {
  run: EffectRun | undefined;
  rows: RunRowOptions;
}

/** Runs the image stages of `pipeline` over the chosen source image, or a test card until one is
 *  chosen, plays its audio stages live, and registers the Run menu and View's run rows. */
export function usePipelineRun(pipeline: EffectPipeline): PipelineRun {
  const { sources, replace } = useSourceImage();
  const [showValues, setShowValues] = useChartPref('pipeline.showValues');
  const [showPreviews, setShowPreviews] = useChartPref('pipeline.showPreviews');
  const [showSpectrum, setShowSpectrum] = useChartPref('pipeline.showSpectrum');
  const picks = useLatestOnly();
  const split = useDomains(pipeline);
  const runner = useEffectRunner({
    pipeline: split.image, evaluators: imageEvaluators, kinds: imageValueKinds, previews: showPreviews,
    ...(sources !== undefined ? { sources } : {}),
  });
  const audio = usePipelineAudio(split.audio, showPreviews ? (showSpectrum ? 'spectrum' : 'scope') : 'off');
  const r = runner.runner;
  const hasAudio = split.audio.stages.length > 0;
  // A live audio graph plays; it has no pass to run once or step through.
  const runs = () => can(split.image.stages.length > 0 || !hasAudio);
  // An audio-only pipeline leaves the image runner idle; one with no audio makes no engine.
  const imagePlays = split.image.stages.length > 0 || !hasAudio;
  const imagePaused = () => imagePlays && !r.state.playing;
  const audioPaused = () => hasAudio && audio.runner?.state.playing !== true;
  const playing = () => r.state.playing || audio.runner?.state.playing === true;
  // The test card is drawn on the first run, not on mount, so the mode costs nothing until it runs.
  const prime = () => {
    if (sources === undefined) replace(testCard(CARD_SIZE), r);
  };

  useCommand(RUN_ACTIONS.run, 'Run', () => { prime(); void r.run(); }, { enabled: runs });
  useCommand(RUN_ACTIONS.step, 'Step', () => { prime(); void r.step(); }, { enabled: runs });
  // Play starts whichever half is not playing, so a half that failed to start can be retried.
  useCommand(RUN_ACTIONS.play, 'Play', () => {
    if (imagePaused()) { prime(); r.play(); }
    if (audioPaused()) audio.wake().play().catch(reportFailure('Could not play the audio'));
  }, { enabled: () => can(imagePaused() || audioPaused()) });
  useCommand(RUN_ACTIONS.pause, 'Pause', () => { r.pause(); audio.runner?.pause(); }, { enabled: () => can(playing()) });
  useCommand(RUN_ACTIONS.reset, 'Reset', () => { r.reset(); audio.runner?.reset(); });
  useCommand(RUN_ACTIONS.source, 'Choose Source Image…', () => {
    chooseImage(picks).then((image) => { if (image !== null) replace(image, r); })
      .catch(reportFailure('Could not read the image'));
  });
  useCommand(RUN_ACTIONS.audioSource, 'Choose Source Audio…', () => {
    audio.chooseSource().catch(reportFailure('Could not read the audio'));
  });
  useCommand(RUN_ACTIONS.showValues, 'Show Values', () => setShowValues(!showValues), { active: () => showValues });
  useCommand(RUN_ACTIONS.showPreviews, 'Show Previews', () => setShowPreviews(!showPreviews), { active: () => showPreviews });
  useCommand(RUN_ACTIONS.showSpectrum, 'Show Spectrum', () => setShowSpectrum(!showSpectrum), {
    active: () => showSpectrum, enabled: () => can(showPreviews),
  });

  const rows = useMemo(() => ({ showValues, showPreviews }), [showValues, showPreviews]);
  const merged = useMemo(() => mergeRuns(runner.run, audio.run), [runner.run, audio.run]);
  return { run: merged, rows };
}

type SourceRunner = Pick<EffectRunner, 'setSources' | 'idle'>;

/** The source image a runner runs over. Each one let go of, replaced or held at unmount, is closed
 *  once the runner has finished every run that could read it. */
export function useSourceImage(): {
  sources: { image: ImageBitmap } | undefined;
  /** Hands `runner` `image` as its source now, and lets go of the one before; after unmount, closes `image`. */
  replace(image: ImageBitmap, runner: SourceRunner): void;
} {
  const [sources, setSources] = useState<{ image: ImageBitmap } | undefined>(undefined);
  const held = useRef<{ image: ImageBitmap; runner: SourceRunner } | null>(null);
  // An image decoded after unmount would be held past the cleanup that closes the last one.
  const mounted = useRef(false);
  const release = (was: { image: ImageBitmap; runner: SourceRunner } | null) => {
    if (was !== null) void was.runner.idle().then(() => was.image.close());
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      release(held.current);
      held.current = null;
    };
  }, []);
  const replace = (image: ImageBitmap, runner: SourceRunner) => {
    if (!mounted.current) {
      image.close();
      return;
    }
    const was = held.current;
    if (was?.image === image) return;
    const next = { image };
    runner.setSources(next);
    held.current = { image, runner };
    setSources(next);
    release(was);
  };
  return { sources, replace };
}

/** The image picked, or null for none or for one a later pick of `picks` has overtaken while it decoded,
 *  whose decode failure is no one's either. */
export async function chooseImage(picks: Latest): Promise<ImageBitmap | null> {
  const file = await pickFile('image/*');
  if (file === null) return null;
  const mine = picks.take();
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch (err) {
    if (!mine()) return null;
    throw err;
  }
  if (mine()) return image;
  image.close();
  return null;
}
