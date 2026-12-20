import { useContext, useMemo } from 'react';
import type { Instrument } from '../instrument/types';
import { useLabCommandsOptional } from '../lab/LabContext';
import { TrialIdContext } from '../state/context';
import { useAskedSchema } from './asker';
import { resolveConfigSchema } from './resolve';
import type { ResolvedConfig } from './types';

const NO_RULES: readonly [] = [];

const NO_CONFIG: ResolvedConfig = {
  group: { name: '', children: {} },
  sections: [],
  showIf: new Map(),
  renderers: {},
  dialogs: {},
};

/**
 * An instrument's controls, resolved against the surrounding lab's rules.
 *
 * Resolution cannot happen in `defineInstrument` — rules are lab-scoped and
 * that runs at module load — so it happens here, at render. An instrument
 * declaring no `config` gets an empty schema. Its functions are asked for
 * `trialId`, or for the trial around it where none is given, and asked again
 * when the instrument's `answers` for that trial move.
 */
export function useConfigSchema(
  // biome-ignore lint/suspicious/noExplicitAny: instruments are stored contravariantly; see InstrumentList
  instrument: Instrument<any, any, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  trialId?: string,
): ResolvedConfig {
  const lab = useLabCommandsOptional();
  const rules = lab?.configRules ?? NO_RULES;
  // Keyed by the schema rather than the instrument, whose `config` may be replaced in place.
  const schema = instrument.config;
  const resolved = useMemo(
    () => (schema ? resolveConfigSchema(schema, rules) : NO_CONFIG),
    [schema, rules],
  );
  const around = useContext(TrialIdContext);
  return useAskedSchema(resolved, instrument.answers, trialId ?? around);
}
