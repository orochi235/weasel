/** A root's dispatch trace read a slice at a time, each read picking up where the last left off. */
import type { SerializedValue } from './protocol';
import type { DevtoolsClient } from './client';

/** What one read hands back. `coords` is present only while coord records are asked for. */
export interface TraceRead {
  entries: SerializedValue[];
  /** Where the trace stands after `entries`: the last of them is record `cursor - 1` of the canvas's ring. */
  cursor: number;
  live: SerializedValue;
  coords?: SerializedValue[];
  /** Where the coord records stand after `coords`, as `cursor` does for `entries`; present with `coords`. */
  coordCursor?: number;
}

/** A cursor over one root's dispatch trace, and over its coord records once asked. */
export interface TraceFollower {
  /** The trace and, when on, the coord records recorded since the last read. Reads run one after another. */
  read(): Promise<TraceRead>;
  /** Ask for coord records from the next read on. Turned on, it starts from the oldest the canvas still holds. */
  setCoords(on: boolean): void;
  /** Where the trace and the coord records stand on the canvas now, as the `cursor` and `coordCursor` a read would
   *  end at: a boundary every record after it is numbered at or past. Not queued behind reads, and moves no cursor. */
  tail(): Promise<{ cursor: number; coordCursor: number }>;
}

/** A cursor past any ring's end: a read from it hands back no record, only where the ring stands. */
const PAST_END = Number.MAX_SAFE_INTEGER;

/** Follow `rootId`'s dispatch trace through `client`, from the oldest record the canvas still holds. */
export function followTrace(client: DevtoolsClient, rootId: string): TraceFollower {
  let cursor = 0;
  let coordCursor: number | null = null;
  // Bumped each time coords are turned on, so an answer to a read sent before then is not taken as the restart.
  let coordRun = 0;
  let last: Promise<unknown> = Promise.resolve();

  const readOnce = async (run: number | null): Promise<TraceRead> => {
    const slice = await client.request(rootId, {
      type: 'get-trace', cursor, ...(run !== null ? { coordCursor: (run === coordRun ? coordCursor : null) ?? 0 } : {}),
    });
    cursor = slice.cursor;
    const out: TraceRead = { entries: slice.entries, cursor: slice.cursor, live: slice.live };
    if (slice.coords && coordCursor !== null && run === coordRun) {
      coordCursor = slice.coords.cursor;
      out.coords = slice.coords.entries;
      out.coordCursor = slice.coords.cursor;
    }
    return out;
  };

  return {
    read() {
      const run = coordCursor === null ? null : coordRun;
      const read = () => readOnce(run);
      const next = last.then(read, read);
      last = next.catch(() => undefined);
      return next;
    },
    setCoords(on) {
      if (on && coordCursor === null) { coordCursor = 0; coordRun++; }
      else if (!on) coordCursor = null;
    },
    async tail() {
      const slice = await client.request(rootId, { type: 'get-trace', cursor: PAST_END, coordCursor: PAST_END });
      return { cursor: slice.cursor, coordCursor: slice.coords?.cursor ?? 0 };
    },
  };
}
