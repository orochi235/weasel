import type { ConfigSchema } from '@weasel-js/labkit/config';
import { isPlainObject } from '@weasel-js/registry';
import { layoutBoxOf } from '@weasel-js/routing';
import type { StoryGlobals, StoryLayout } from '../../protocol/messages';
import { captureBoxFits, clampCaptureDpr, type CapturePayload } from '../../vite/capture/payload';
import { type CssOverrides, inForce } from '../cssVars/overrides';
import { effectiveGlobals, GLOBALS_KEY, storyConfig, withStoryGlobals } from '../globals';
import type { TrialInputs } from './captureContext';
import {
  type ForgeComparison,
  type LabConditions,
  resolveComparison,
  resolveContextOf,
  type ResolvedConditions,
  withArgs,
} from './conditions';
import { scrollOf } from './frameScroll';
import type { TrialHit } from './trialAt';

export const STATE_UNSENDABLE = "this story's state cannot be sent to a capture";
export const CONFIG_UNSENDABLE = "this story's config cannot be sent to a capture";
export const NO_STORY = 'this trial shows no story to capture';
export const NO_BOX = "the story's box has no size";
export const BOX_TOO_LARGE = "the story's box exceeds the capture size limit";

/** What a capture of one trial is built from. */
export interface CapturePayloadInput {
  entry: TrialInputs['entry'];
  layout: StoryLayout;
  /** The trial's whole config, forge's `$` keys included. */
  config: unknown;
  state: unknown;
  /** The globals the capture renders under: the comparison resolved over the trial's own. */
  globals: StoryGlobals;
  overrides: CssOverrides;
  /** The story's host, whose box the capture takes. */
  host: HTMLElement;
  dpr: number;
  /** The comparison, whose args are laid over the config and whose DPR, if any, replaces `dpr`. */
  resolved: ResolvedConditions;
  lab: CapturePayload['lab'];
  colorScheme: CapturePayload['colorScheme'];
  /** Where the story's playhead stands while paused; null while it plays, or with no timeline. */
  playhead: number | null;
}

/** Whether `round`, `value` sent through JSON, is `value` again: nothing dropped, nothing turned into something else. */
function survived(value: unknown, round: unknown): boolean {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value === round;
  if (typeof value === 'number') return Number.isFinite(value) && value === round;
  if (Array.isArray(value)) {
    if (!Array.isArray(round) || value.length !== round.length) return false;
    // `every` skips a hole, which JSON writes as null.
    for (let i = 0; i < value.length; i += 1) if (!Object.hasOwn(value, i) || !survived(value[i], round[i])) return false;
    return true;
  }
  if (!isPlainObject(value) || !isPlainObject(round)) return false;
  const keys = Object.keys(value);
  return keys.length === Object.keys(round).length && keys.every((key) => Object.hasOwn(round, key) && survived(value[key], round[key]));
}

/** A snapshot of the value the capture receives, or why it cannot travel as JSON. */
function captureSnapshot(build: () => unknown, reason: string): { value: unknown } | { unavailable: string } {
  try {
    const value = withoutUndefined(build(), new WeakSet());
    if (value === undefined) return { value };
    const round: unknown = JSON.parse(JSON.stringify(value));
    return survived(value, round) ? { value: round } : { unavailable: reason };
  } catch {
    return { unavailable: reason };
  }
}

/** `value` without its plain objects' undefined entries, which JSON drops and a story reads as unset either way. */
function withoutUndefined(value: unknown, ancestors: WeakSet<object>): unknown {
  if (!Array.isArray(value) && !isPlainObject(value)) return value;
  if (ancestors.has(value)) throw new TypeError('Cyclic capture input');
  ancestors.add(value);
  const result = Array.isArray(value)
    ? value.map((item) => withoutUndefined(item, ancestors))
    : Object.fromEntries(
      Object.entries(value).flatMap(([key, v]) => (v === undefined ? [] : [[key, withoutUndefined(v, ancestors)]])),
    );
  ancestors.delete(value);
  return result;
}

/**
 * The payload a capture of the trial takes, or why it cannot be sent: a capture renders the story in another
 * document, so its config and state have to survive JSON on the way, and anything that does not would render a
 * different story.
 */
export function capturePayload(input: CapturePayloadInput): CapturePayload | { unavailable: string } {
  const { entry, layout, config, state, globals, overrides, host, dpr, resolved, lab, colorScheme, playhead } = input;
  const sentState = captureSnapshot(() => state, STATE_UNSENDABLE);
  if ('unavailable' in sentState) return sentState;
  const sent = captureSnapshot(() => withArgs(storyConfig(config), resolved.args), CONFIG_UNSENDABLE);
  if ('unavailable' in sent) return sent;
  const { width, height } = layoutBoxOf(host);
  const box = { width, height };
  if (!(width > 0 && height > 0)) return { unavailable: NO_BOX };
  const captureDpr = clampCaptureDpr(resolved.dpr ?? dpr);
  if (!captureBoxFits(box, captureDpr)) return { unavailable: BOX_TOO_LARGE };
  const isolate = entry.isolate !== undefined;
  return {
    story: entry.id,
    isolate,
    config: sent.value,
    state: sentState.value,
    globals,
    // The frame declares only the overrides in force; one it refuses would make the capture refuse the payload.
    overrides: Object.fromEntries(Object.entries(overrides).filter(([name, value]) => inForce(name, value))),
    playhead: isolate ? null : playhead,
    box,
    layout,
    dpr: captureDpr,
    scroll: scrollOf(host),
    lab,
    colorScheme,
  };
}

/**
 * The payload a Pixels lens over `hit` sends: `trial`'s story under `c`, resolved against the lab as it is now and
 * over the trial's own globals, pins included, the way a Live copy of it renders.
 */
export function trialPayload(
  trial: TrialInputs | null,
  lab: LabConditions,
  hit: TrialHit,
  dpr: number,
  c: ForgeComparison | null,
  /** The trial's config schema, where known: the comparison's args are only those it takes. */
  schema?: ConfigSchema<unknown> | null,
): CapturePayload | { unavailable: string } {
  if (!trial) return { unavailable: NO_STORY };
  const ctx = resolveContextOf(lab);
  const own = withStoryGlobals(effectiveGlobals(
    lab.labValues,
    (trial.config as Record<string, unknown> | null | undefined)?.[GLOBALS_KEY],
    lab.declarations,
  ), trial.storyGlobals);
  const resolved = resolveComparison(c, own, ctx, schema);
  const colorScheme = ctx.prefersDark ? 'dark' : 'light';
  const { playhead, ...inputs } = trial;
  return capturePayload({
    ...inputs,
    playhead: playhead(),
    globals: resolved.globals,
    host: hit.host,
    dpr,
    resolved,
    lab: { globals: lab.labValues, mode: lab.mode === 'auto' ? colorScheme : lab.mode },
    colorScheme,
  });
}
