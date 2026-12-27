import type { Instrument, InstrumentList } from '@weasel-js/labkit';
import { sameList } from '@weasel-js/registry';
import type { FrameSetup } from '../frame/FrameController';
import { stableStringify } from '../protocol/messages';
import type { IndexEntry } from '../story/types';
import { type AnswerBook, createAnswerBook } from './answers';
import { documentInstrument, type Loaded, pendingInstrument } from './documentInstrument';
import type { GlobalDeclarations } from './globals';
import type { FrameReady } from './readyKey';
import type { StoryHosts } from './storyHosts';
import { storyInstrument } from './storyInstrument';

/** One entry's instrument, with everything it was built from, so an unchanged entry keeps it. */
interface Built {
  entryKey: string;
  ready: FrameReady | undefined;
  loaded: Loaded | undefined;
  fault: Error | undefined;
  frameUrl: string;
  globals: GlobalDeclarations;
  setup: FrameSetup | undefined;
  inDocument: boolean;
  generation: number;
  instrument: Instrument<unknown, unknown>;
}

/** Each entry's built instrument and answer book, and the list the lab is handed. */
export interface InstrumentCache {
  built: ReadonlyMap<string, Built>;
  books: ReadonlyMap<string, AnswerBook>;
  /** The frame each entry was in, as {@link framesOf} names it. */
  frames: ReadonlyMap<string, string>;
  list: InstrumentList;
}

export const EMPTY_CACHE: InstrumentCache = { built: new Map(), books: new Map(), frames: new Map(), list: [] };

/** What is known of each entry so far, by entry id. */
export interface EntryStates {
  readies: ReadonlyMap<string, FrameReady>;
  loaded: ReadonlyMap<string, Loaded>;
  faults: ReadonlyMap<string, Error>;
  generations: ReadonlyMap<string, number>;
}

/** What every entry's instrument is built with. */
export interface InstrumentInputs {
  frameUrl: string;
  globals: GlobalDeclarations;
  setup: FrameSetup;
  hosts: StoryHosts | undefined;
  /** Given, an entry without `isolate` renders in the workshop document. */
  inDocument: boolean;
  onReady: (entry: IndexEntry, ready: FrameReady) => void;
  request: (entry: IndexEntry) => void;
}

/** Whether `entry` renders in the workshop document, its module loaded there, rather than in a frame that reports. */
export const rendersInDocument = (entry: IndexEntry, inDocument: boolean): boolean => inDocument && entry.isolate === undefined;

/** What tells one frame of an entry from the next: a new frame URL or a reload replaces it. */
export function framesOf(
  index: readonly IndexEntry[],
  { frameUrl, inDocument, generations }: Pick<InstrumentInputs, 'frameUrl' | 'inDocument'> & Pick<EntryStates, 'generations'>,
): ReadonlyMap<string, string> {
  return new Map(
    index
      .filter((entry) => !rendersInDocument(entry, inDocument))
      .map((entry) => [entry.id, JSON.stringify([frameUrl, generations.get(entry.id) ?? 0])]),
  );
}

/** Whether entry `id` was in a frame `before` and is in that one `now`, so what the frame reported still holds. */
export const sameFrame = (before: ReadonlyMap<string, string>, now: ReadonlyMap<string, string>, id: string): boolean =>
  before.has(id) && before.get(id) === now.get(id);

/** `entry`'s instrument as `held` built it if nothing it was built from has changed, otherwise built anew. */
function buildEntry(entry: IndexEntry, held: Built | undefined, answers: AnswerBook, states: EntryStates, inputs: InstrumentInputs): Built {
  const { frameUrl, globals, setup, hosts, onReady, request } = inputs;
  const ready = states.readies.get(entry.id);
  const inDocument = rendersInDocument(entry, inputs.inDocument);
  const had = states.loaded.get(entry.id);
  const fault = states.faults.get(entry.id);
  const generation = states.generations.get(entry.id) ?? 0;
  const entryKey = stableStringify(entry);
  return held &&
    held.entryKey === entryKey &&
    held.ready === ready &&
    held.loaded === had &&
    held.fault === fault &&
    held.frameUrl === frameUrl &&
    held.globals === globals &&
    held.setup === setup &&
    held.inDocument === inDocument &&
    held.generation === generation
    ? held
    : {
        entryKey,
        ready,
        loaded: had,
        fault,
        frameUrl,
        globals,
        setup,
        inDocument,
        generation,
        instrument: !inDocument
          ? storyInstrument({ entry, ready, answers, frameUrl, onReady, globals, setup, generation })
          : had
            ? documentInstrument({ entry, loaded: had, setup, globals, ...(hosts ? { hosts } : {}) })
            : pendingInstrument({ entry, globals, load: request, generation, ...(fault ? { fault } : {}) }),
      };
}

/**
 * The cache for `index`, keeping from `previous` each instrument nothing has changed under, each answer book whose
 * frame is the same, and the list itself when every instrument in it is the same.
 */
export function buildInstruments(
  previous: InstrumentCache,
  index: readonly IndexEntry[],
  states: EntryStates,
  inputs: InstrumentInputs,
): InstrumentCache {
  const built = new Map<string, Built>();
  const books = new Map<string, AnswerBook>();
  const frames = framesOf(index, { ...inputs, generations: states.generations });
  const list = index.map((entry) => {
    // What a frame answered holds only for that frame, as its `ready` does.
    const answers = (sameFrame(previous.frames, frames, entry.id) ? previous.books.get(entry.id) : undefined) ?? createAnswerBook();
    books.set(entry.id, answers);
    const kept = buildEntry(entry, previous.built.get(entry.id), answers, states, inputs);
    built.set(entry.id, kept);
    return kept.instrument;
  });
  const unchanged = sameList(list, previous.list);
  return { built, books, frames, list: unchanged ? previous.list : list };
}
