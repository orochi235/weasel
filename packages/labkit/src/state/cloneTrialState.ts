import type { Instrument } from '../instrument/types';

/** How an instrument's state survives a copy: its `serialize` and `deserialize`, where it has them. */
export type TrialStateCodec = Pick<Instrument, 'serialize' | 'deserialize'>;

/** A copy of a trial's `state`, made through `codec` where it has both halves, so a class instance it
 *  round-trips comes back one; `structuredClone` otherwise. `config` is what `deserialize` is handed. */
export function cloneTrialState(
  codec: TrialStateCodec | undefined,
  state: unknown,
  config: unknown,
): unknown {
  return codec?.serialize && codec.deserialize && state !== undefined
    ? codec.deserialize(structuredClone(codec.serialize(state)), config)
    : structuredClone(state);
}
