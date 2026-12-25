import { createPart } from '@weasel-js/registry';
import type { InstrumentSerializers } from './types';

/** How a state was written: the `serialize` of the definition that wrote it, or none. */
export type StateCodec = InstrumentSerializers[string];

/**
 * The trials of a lab store whose state the instrument definition now in force could not convert, each with the
 * codec of the definition its state still belongs to. While a trial is listed, its record is not written and no
 * snapshot is taken of it, since the new serializer would read the old state; a later definition is tried from the
 * listed codec. A trial leaves the list once its state converts, or another tab's record, a snapshot load or a reset
 * replaces it, or it closes.
 */
export const staleTrialsOf = createPart((_store: object) => new Map<string, StateCodec>());
