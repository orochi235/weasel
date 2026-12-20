import { createHolds, createKeyedEmitter, getOwn } from '@weasel-js/registry';
import { type ConfigAnswers, configKey } from '../protocol/messages';
import type { SchemaAnswers } from '../protocol/schema';
import { storyConfig } from './globals';

/** What the frames of one isolated story answered, kept per trial: two trials at one config may differ, since a story
 *  can hold args in its frame. An absent `trialId` is a view outside every trial. */
export interface AnswerBook extends SchemaAnswers {
  disabled(path: string, config: unknown, trialId?: string): boolean;
  resolved(path: string, config: unknown, trialId?: string): unknown;
  record(answers: ConfigAnswers, trialId?: string): void;
  /** Marks `config` as the one `trialId` shows until the returned release runs. */
  hold(config: unknown, trialId?: string): () => void;
  /** Hears `trialId`'s answer for a config it holds change. */
  subscribe(trialId: string | undefined, fn: () => void): () => void;
  /** Differs after every changed answer, whichever trial's. */
  version(): number;
}

const KEPT_ANSWERS = 50;

const UNANSWERED = configKey({ hidden: [], errors: {}, disabled: [], resolved: {} });

interface Answer {
  hidden: readonly string[];
  errors: Readonly<Record<string, string[]>>;
  disabled: readonly string[];
  resolved: Readonly<Record<string, unknown>>;
  key: string;
}

/** Keeps the last 50 answers, and the answer for every config a trial holds. A config the trial has no answer for
 *  shows every node and reports no errors.
 *  Subscribers hear of an answer only when it differs from the one kept for its config, and its trial holds that config. */
export function createAnswerBook(): AnswerBook {
  const kept = new Map<string, Answer>();
  const answered = createKeyedEmitter<string | undefined>();
  const held = createHolds<string>();
  let version = 0;
  const entryKey = (trialId: string | undefined, key: string) => `${JSON.stringify(trialId ?? null)} ${key}`;
  const keyOf = (config: unknown, trialId: string | undefined) => entryKey(trialId, configKey(storyConfig(config)));
  const answerFor = (config: unknown, trialId: string | undefined) => kept.get(keyOf(config, trialId));

  return {
    record(answers, trialId) {
      const disabled = answers.disabled ?? [];
      const resolved = answers.resolved ?? {};
      const key = configKey({ hidden: answers.hidden, errors: answers.errors, disabled, resolved });
      const at = entryKey(trialId, answers.configKey);
      const changed = key !== (kept.get(at)?.key ?? UNANSWERED);
      kept.delete(at);
      kept.set(at, { hidden: answers.hidden, errors: answers.errors, disabled, resolved, key });
      for (const oldest of kept.keys()) {
        if (kept.size <= KEPT_ANSWERS) break;
        if (!held.has(oldest)) kept.delete(oldest);
      }
      if (!changed) return;
      version += 1;
      if (held.has(at)) answered.emit(trialId);
    },
    hold: (config, trialId) => held.hold(keyOf(config, trialId)),
    hidden(path, config, trialId) {
      const hidden = answerFor(config, trialId)?.hidden;
      return hidden?.some((h) => path === h || path.startsWith(`${h}.`)) ?? false;
    },
    disabled(path, config, trialId) {
      return answerFor(config, trialId)?.disabled.includes(path) ?? false;
    },
    resolved(path, config, trialId) {
      const resolved = answerFor(config, trialId)?.resolved;
      return resolved ? getOwn(resolved, path) : undefined;
    },
    errors(path, config, trialId) {
      const errors = answerFor(config, trialId)?.errors;
      return errors && Object.hasOwn(errors, path) ? errors[path]! : [];
    },
    subscribe: answered.subscribe,
    version: () => version,
  };
}
