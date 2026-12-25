import { crumbTitle } from './Crumbs';
import type { Instrument } from '@weasel-js/labkit';
import { type ConfigSchema, f } from '@weasel-js/labkit/config';
import type { FrameSetup } from '../frame/FrameController';
import { schemaFromDescription } from '../protocol/schema';
import type { IndexEntry } from '../story/types';
import type { AnswerBook } from './answers';
import { createFrameActions } from './frameActions';
import { FrameView } from './FrameView';
import { CaptureInputs } from './loupe/CaptureInputs';
import { type GlobalDeclarations, withGlobals } from './globals';
import { type FrameReady, readyKey } from './readyKey';
import { DEFAULT_LAYOUT } from '../protocol/messages';

export interface StoryInstrumentOptions {
  entry: IndexEntry;
  /** The frame's `ready`, once one arrived; absent, the instrument is provisional. */
  ready?: FrameReady;
  answers: AnswerBook;
  frameUrl: string;
  onReady: (entry: IndexEntry, ready: FrameReady) => void;
  /** Declared globals, which the schema gains as a `$globals` group of per-trial pins. */
  globals?: GlobalDeclarations;
  /** The workshop's frame setup, which applies the globals to a lens copy's host. */
  setup?: FrameSetup;
  /** How many times the story's file was loaded again; each one loads its frame afresh. */
  generation?: number;
}

/** A story as a lab instrument. Its frame reads the lab's globals from the surrounding `StoryGlobalsContext`. */
export function storyInstrument(options: StoryInstrumentOptions): Instrument<unknown, unknown> {
  const { entry, ready, answers, frameUrl, onReady, globals = {}, setup, generation = 0 } = options;
  const frames = createFrameActions();
  const config = withGlobals(
    ready
      ? schemaFromDescription(ready.schema, { hidden: answers.hidden, errors: answers.errors, disabled: answers.disabled, resolved: answers.resolved, run: frames.run })
      : (f.schema({}) as ConfigSchema<unknown>),
    globals,
  );
  const descriptionKey = ready ? readyKey(ready) : null;
  const viewport = ready ? ready.viewport : entry.viewport;
  return {
    name: entry.id,
    ...crumbTitle(entry),
    config,
    answers,
    initialState: () => null,
    render: (ctx) => (
      <>
        <FrameView
          entry={entry}
          frameUrl={frameUrl}
          answers={answers}
          onReady={onReady}
          descriptionKey={descriptionKey}
          ctx={ctx}
          actions={frames}
          generation={generation}
          {...(setup ? { setup } : {})}
          {...(ready?.globals ? { storyGlobals: ready.globals } : {})}
        />
        <CaptureInputs entry={entry} layout={ready?.layout ?? DEFAULT_LAYOUT} config={ctx.config} state={ctx.state} storyGlobals={ready?.globals} />
      </>
    ),
    // Taken from the index until the frame reports, so the trial does not move the frame into a stage and reload it.
    ...(viewport ? { stage: { size: { width: viewport.width, height: viewport.height } } } : {}),
  };
}
