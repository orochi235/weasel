/**
 * The sequence tools' options: the same groups as their actions' params
 * (`authorParams`), so an options row and the last-operation panel are one form.
 */
import type { ToolOptionsSpec } from '@weasel-js/routing';
import { ADD_MARK_ACTION_ID, ADD_PARTICIPANT_ACTION_ID } from './authorActions';
import { DRAW_MESSAGE_ACTION_ID, WRAP_FRAGMENT_ACTION_ID } from './authorDrags';
import { SEQUENCE_FRAGMENT_PARAMS, SEQUENCE_MARK_PARAMS, SEQUENCE_MESSAGE_PARAMS, SEQUENCE_PARTICIPANT_PARAMS } from './authorParams';

// The options below are typed by `typeof`, not inferred: an inferred type here spells out prefs-schema's types, which this file does not
// import, and the declaration build can then copy them into this package's `.d.ts` instead of importing them.

/** The Participant tool's options. */
export const SEQUENCE_PARTICIPANT_OPTIONS: { actionId: string; prefs: typeof SEQUENCE_PARTICIPANT_PARAMS } = { actionId: ADD_PARTICIPANT_ACTION_ID, prefs: SEQUENCE_PARTICIPANT_PARAMS } satisfies ToolOptionsSpec;
/** The Message tool's options. */
export const SEQUENCE_MESSAGE_OPTIONS: { actionId: string; prefs: typeof SEQUENCE_MESSAGE_PARAMS } = { actionId: DRAW_MESSAGE_ACTION_ID, prefs: SEQUENCE_MESSAGE_PARAMS } satisfies ToolOptionsSpec;
/** The Fragment tool's options. */
export const SEQUENCE_FRAGMENT_OPTIONS: { actionId: string; prefs: typeof SEQUENCE_FRAGMENT_PARAMS } = { actionId: WRAP_FRAGMENT_ACTION_ID, prefs: SEQUENCE_FRAGMENT_PARAMS } satisfies ToolOptionsSpec;
/** The Mark tool's options. */
export const SEQUENCE_MARK_OPTIONS: { actionId: string; prefs: typeof SEQUENCE_MARK_PARAMS } = { actionId: ADD_MARK_ACTION_ID, prefs: SEQUENCE_MARK_PARAMS } satisfies ToolOptionsSpec;
