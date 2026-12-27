import { type Instrument, TrialTransport } from '@weasel-js/labkit';
import { type ConfigAsker, type ConfigSchema, f } from '@weasel-js/labkit/config';
import { useEffect, useRef } from 'react';
import type { FrameSetup } from '../frame/FrameController';
import type { IndexEntry } from '../story/types';
import { clockSpecOf } from '../timeline/clockSpec';
import '../timeline/transport.css';
import { crumbTitle } from './Crumbs';
import { type GlobalDeclarations, storyConfig, withGlobals } from './globals';
import { IndexTrial } from './IndexTrial';
import type { Loaded } from '../story/indexBundle';
import { CaptureInputs } from './loupe/CaptureInputs';
import type { StoryHosts } from './storyHosts';
import { storyMarks } from './storyMarks';
import { StoryTrial } from './StoryTrial';
import { storyState } from './openingFault';
import { openingOrFault } from './useOpeningState';

export type { Loaded };

export interface DocumentInstrumentOptions {
  entry: IndexEntry;
  loaded: Loaded;
  setup: FrameSetup;
  globals?: GlobalDeclarations;
  /** The workshop's story hosts. Without them the instrument takes no marks. */
  hosts?: StoryHosts;
}

/** A loaded story, or index page, as a lab instrument rendering in the workshop document. */
export function documentInstrument(options: DocumentInstrumentOptions): Instrument<unknown, unknown> {
  const { entry, loaded, setup, globals = {}, hosts } = options;
  const schema = loaded.kind === 'story' ? loaded.story.config : (f.schema({}) as ConfigSchema<unknown>);
  const timeline = loaded.kind === 'story' ? loaded.story.timeline : null;
  const config = withGlobals(schema, globals);
  return {
    name: entry.id,
    ...crumbTitle(entry),
    config,
    ...(loaded.kind === 'story' && loaded.story.answers ? { answers: loaded.story.answers } : {}),
    initialState: (c) => loaded.kind === 'story' ? openingOrFault(loaded.story, storyConfig(c)) : null,
    render: (ctx) => (
      <>
        {loaded.kind === 'story' ? (
          <StoryTrial key={loaded.story.id} story={loaded.story} setup={setup} ctx={ctx} />
        ) : (
          <IndexTrial bundle={loaded.bundle} setup={setup} config={ctx.config} />
        )}
        <CaptureInputs
          entry={entry}
          layout={loaded.kind === 'story' ? loaded.story.layout : 'fullscreen'}
          config={ctx.config}
          state={storyState(ctx.state)}
          storyGlobals={loaded.kind === 'story' ? loaded.story.globals : undefined}
          timed={timeline !== null}
        />
      </>
    ),
    ...(hosts ? { annotations: storyMarks(hosts) } : {}),
    ...(loaded.kind === 'story' && loaded.story.viewport
      ? { stage: { size: { width: loaded.story.viewport.width, height: loaded.story.viewport.height } } }
      : {}),
    ...(timeline
      ? {
          clock: (c: unknown, asker?: ConfigAsker) => {
            const spec = timeline(storyConfig(c), asker?.trialId);
            return spec ? clockSpecOf(spec) : null;
          },
          chrome: [{ id: 'fg-transport', region: 'status', render: (c) => <TrialTransport trialId={c.trialId} className="fg-transport" /> }],
        }
      : {}),
  };
}

export interface PendingInstrumentOptions {
  entry: IndexEntry;
  globals?: GlobalDeclarations;
  /** Asked for the entry's module as each trial's face mounts. */
  load: (entry: IndexEntry) => void;
  /** Why the module could not load, when it could not. */
  fault?: Error;
  /** Bumped by a reload, so a face already mounted asks again. */
  generation?: number;
}

/** Why a trial has no story to show, drawn over its whole stage. */
function Fault({ phase, message }: { phase: string; message: string }) {
  return (
    <div className="fg-fault" role="alert">
      <span className="fg-fault__phase">{phase}</span>
      <p className="fg-fault__message">{message}</p>
    </div>
  );
}

/**
 * The instrument's face while its module loads, and the fault when the load fails. It asks for the load once as it
 * mounts, a fault already standing included, since a failed import is made again on the next request; a fault arriving
 * after that asks for nothing, so an import that always fails is tried once per opening.
 */
function StoryLoad({ entry, load, fault }: PendingInstrumentOptions) {
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current && fault) return;
    asked.current = true;
    load(entry);
  }, [entry, load, fault]);
  return (
    <div className="fg-story fg-story--loading" data-fg-layout="fullscreen">
      {fault ? <Fault phase="import" message={fault.message} /> : null}
    </div>
  );
}

/** An entry's instrument before its module has loaded: an empty schema, and a render that asks for the load. */
export function pendingInstrument(options: PendingInstrumentOptions): Instrument<unknown, unknown> {
  const { entry, globals = {} } = options;
  const config = withGlobals(f.schema({}) as ConfigSchema<unknown>, globals);
  return {
    name: entry.id,
    ...crumbTitle(entry),
    config,
    initialState: () => null,
    render: () => <StoryLoad key={options.generation ?? 0} {...options} />,
  };
}

/** The instrument a trial runs when the URL names `id` and no story has it, so the stage says so. */
export function missingInstrument(id: string, globals: GlobalDeclarations = {}): Instrument<unknown, unknown> {
  const config = withGlobals(f.schema({}) as ConfigSchema<unknown>, globals);
  return {
    name: id,
    title: `No story ${id}`,
    config,
    initialState: () => null,
    render: () => (
      <div className="fg-story fg-story--loading" data-fg-layout="fullscreen">
        <Fault phase="route" message={`No story ${id}`} />
      </div>
    ),
  };
}
