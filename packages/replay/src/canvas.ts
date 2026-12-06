/**
 * Input recording as one `<SceneCanvas ambient>` entry: `attach` binds the
 * session to the mounted canvas, and Record and Play are actions a command
 * bar draws from the registry.
 */

// Side-effect import: augments DepSchema with `recording`.
import './depSchemaAugmentation';

import { ActionDisabledReason, type Action, type ActionDeps, type ImmediateParams } from '@weasel-js/routing';
import type { SurfaceContribution } from '@weasel-js/core';
import type { RecordingSession } from './session';
import { icon } from './icons.gen';

/** Id of the action that starts a recording, or stops and saves the one in flight. */
export const REPLAY_RECORD_ID = 'replay.record';
/** Id of the action that picks a recording and replays it, or stops the replay in flight. */
export const REPLAY_PLAY_ID = 'replay.play';

/** Options for {@link createRecordingContribution}, which adds Record and Play to a canvas. */
export interface RecordingContributionOptions {
  /** The contribution's id; `'replay.recording'` unless given. */
  id?: string;
  /** The action group Record and Play join, for a bar that draws a group; `'record'` unless given. */
  group?: string;
}

type RecordingAction = Action & { requires: ['recording'] };

const read = (deps?: ActionDeps): RecordingSession | undefined => deps?.recording;

function createRecordAction(session: RecordingSession, group: string): RecordingAction {
  const { recordKey } = session;
  return {
    id: REPLAY_RECORD_ID,
    label: 'Record input',
    icon: icon('record'),
    group,
    ...(recordKey === undefined ? {} : {
      defaultBinding: [{ spec: { kind: 'key', key: recordKey }, opts: { id: `${REPLAY_RECORD_ID}.key` } }],
    }),
    requires: ['recording'],
    active: (deps) => read(deps)?.recording === true,
    enabled: (deps) => read(deps)?.playing !== true || ActionDisabledReason.NotApplicable,
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        if ((params as ImmediateParams | undefined)?.repeat) return;
        void read(deps)?.toggle();
      },
    },
  };
}

function createPlayAction(group: string): RecordingAction {
  return {
    id: REPLAY_PLAY_ID,
    label: 'Play recording',
    description: 'Pick a recording and replay it; pressed while one plays, stop it.',
    icon: icon('play'),
    group,
    requires: ['recording'],
    active: (deps) => read(deps)?.playing === true,
    enabled: (deps) => {
      const session = read(deps);
      return (!!session && !session.recording) || ActionDisabledReason.NotApplicable;
    },
    invoker: { timing: 'immediate', run: (deps) => { void read(deps)?.play(); } },
  };
}

/**
 * `session` as a canvas contribution: it attaches to the mounted canvas, sources the `recording` dep, and
 * registers Record and Play. Record is bound to the session's `recordKey`, when it has one.
 */
export function createRecordingContribution(
  session: RecordingSession,
  opts: RecordingContributionOptions = {},
): SurfaceContribution {
  const { id = 'replay.recording', group = 'record' } = opts;
  return {
    id,
    eligibility: { always: true },
    actions: [createRecordAction(session, group), createPlayAction(group)],
    deps: { recording: () => session },
    attach: (api) => session.attach(() => api.surface),
  };
}
