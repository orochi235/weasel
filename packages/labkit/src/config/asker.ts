import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { ResolvedConfig } from './types';

/** Who asks a schema's code for an answer, beside the config it is asked under. */
export interface ConfigAsker {
  trialId: string;
}

/**
 * Where an instrument says its schema's functions (`showIf`, `enableIf`, `validate` and an `.auto` resolver) answer
 * by something the config does not hold, which may differ from one trial to the next. A trial asks them again when
 * its answers move; a function learns which trial asks from the `ConfigAsker` it is handed.
 */
export interface AnswerSource {
  /** Hears the answers for `trialId` move under the same config. Returns the unsubscribe. */
  subscribe(trialId: string, listener: () => void): () => void;
  /** A value that differs, by `Object.is`, whenever the answers for `trialId` may have moved. */
  version(trialId: string): unknown;
}

const UNHEARD = (): void => {};

/** The current `version` of `answers` for `trialId`, read again as it moves. */
export function useAnswersVersion(
  answers: AnswerSource | undefined,
  trialId: string | null,
): unknown {
  const subscribe = useCallback(
    (listener: () => void) =>
      answers && trialId !== null ? answers.subscribe(trialId, listener) : UNHEARD,
    [answers, trialId],
  );
  const read = (): unknown => (answers && trialId !== null ? answers.version(trialId) : undefined);
  return useSyncExternalStore(subscribe, read, read);
}

/** `schema` with its functions asked for `trialId`. */
export const askedBy = (schema: ResolvedConfig, trialId: string): ResolvedConfig => ({
  ...schema,
  asker: { trialId },
});

/** {@link askedBy} for a render: a new schema each time the trial's answers move, so whatever is keyed by it asks
 *  again. */
export function useAskedSchema<S extends ResolvedConfig | undefined>(
  schema: S,
  answers: AnswerSource | undefined,
  trialId: string | null,
): S {
  const version = useAnswersVersion(answers, trialId);
  // Held beside the schema, so a moved `version`, or another source whose version happens to match, makes a new one.
  return useMemo(
    () => ({
      answers,
      version,
      asked: schema && trialId !== null ? (askedBy(schema, trialId) as S) : schema,
    }),
    [schema, trialId, answers, version],
  ).asked;
}
