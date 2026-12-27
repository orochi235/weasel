import { describe, expect, it } from 'vitest';
import type { IndexEntry } from '../story/types';
import { buildInstruments, EMPTY_CACHE, type EntryStates, type InstrumentInputs } from './instrumentCache';
import { stableStringify } from '../protocol/messages';

const entry: IndexEntry = { id: 'x--a', title: 'X', name: 'A', exportName: 'A', file: '/x.stories.tsx' };
const inputs = (frameUrl: string): InstrumentInputs => ({
  frameUrl,
  globals: {},
  setup: {},
  hosts: undefined,
  inDocument: false,
  onReady: () => {},
  request: () => {},
});
const states = (generation: number): EntryStates => ({
  readies: new Map(),
  loaded: new Map(),
  faults: new Map(),
  generations: new Map([[entry.id, generation]]),
});

describe('buildInstruments', () => {
  it('keeps an isolated story’s answers while its frame stays, and starts afresh for a new frame URL, a reload, or a stay in the document', () => {
    const first = buildInstruments(EMPTY_CACHE, [entry], states(0), inputs('/frame.html'));
    const book = first.books.get(entry.id)!;
    book.record({ configKey: stableStringify({}), hidden: ['size'], errors: {} });
    expect(book.hidden('size', {})).toBe(true);

    const same = buildInstruments(first, [entry], states(0), inputs('/frame.html'));
    expect(same.books.get(entry.id)).toBe(book);

    const moved = buildInstruments(same, [entry], states(0), inputs('/other.html'));
    expect(moved.books.get(entry.id)).not.toBe(book);
    expect(moved.books.get(entry.id)!.hidden('size', {})).toBe(false);

    moved.books.get(entry.id)!.record({ configKey: stableStringify({}), hidden: ['size'], errors: {} });
    const reloaded = buildInstruments(moved, [entry], states(1), inputs('/other.html'));
    expect(reloaded.books.get(entry.id)!.hidden('size', {})).toBe(false);

    const inDocument = buildInstruments(reloaded, [entry], states(1), { ...inputs('/other.html'), inDocument: true });
    const framed = buildInstruments(inDocument, [entry], states(1), inputs('/other.html'));
    expect(framed.books.get(entry.id)).not.toBe(reloaded.books.get(entry.id));
    expect(framed.books.get(entry.id)).not.toBe(inDocument.books.get(entry.id));
  });
});
