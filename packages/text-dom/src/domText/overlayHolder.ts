/**
 * Whether an overlay's text ends in a caret holder: a line feed kept after a trailing break so the browser draws the
 * empty last line, which is not the node's text. The answer is recorded for one exact text, as each rewrite and each
 * browser input settles it, so a record left by earlier content never decides for what replaced it.
 */

/** An edit the browser is about to make: the characters it replaces, and what it puts there. */
export interface ExpectedInput {
  readonly start: number;
  readonly end: number;
  readonly insert: string;
}

/** What is known of the caret holder of one edit's overlay. Every text here is the whole of what the overlay shows. */
export interface HolderRecord {
  /** Whether `text` ends in the holder. */
  endsIn(text: string): boolean;
  /** Whether the text last recorded did. */
  holds(): boolean;
  /** Record that `text` does or does not. */
  set(text: string, holds: boolean): void;
  /** The browser is about to make `input` over `text`. */
  expect(text: string, input: ExpectedInput): void;
  /** The browser has made its input, leaving `text`. */
  settle(text: string): void;
}

export function createHolderRecord(): HolderRecord {
  let known = { text: '', holds: false };
  /** What the input under way leaves as the node's own text. */
  let expected: string | null = null;
  const endsIn = (text: string): boolean => (text === known.text ? known.holds : infer(known, text));
  const set = (text: string, holds: boolean): void => {
    known = { text, holds };
    expected = null;
  };
  return {
    endsIn,
    holds: () => known.holds,
    set,
    expect(text, { start, end, insert }) {
      const own = endsIn(text) ? text.slice(0, -1) : text;
      set(text, own !== text);
      expected = own.slice(0, start) + insert + own.slice(Math.max(start, end));
    },
    settle(text) {
      const holds = expected !== null && text === expected ? false
        : expected !== null && text === `${expected}\n` ? true : endsIn(text);
      set(text, holds);
    },
  };
}

/** Whether `text` ends in a holder, for an edit of `known` that was not announced or did otherwise than it said: a
 *  line feed `known` ended in is what it was, one that deleting the text after it left last is the node's own, and
 *  any other came with the edit, as a browser's holder does. */
function infer(known: { text: string; holds: boolean }, text: string): boolean {
  if (!text.endsWith('\n')) return false;
  if (known.text.endsWith('\n')) return known.holds;
  return !known.text.startsWith(text);
}

const records = new WeakMap<Element, HolderRecord>();

/** Read `overlay`'s holder from `record`, or from none. */
export function recordHolder(overlay: Element, record: HolderRecord | null): void {
  if (record) records.set(overlay, record);
  else records.delete(overlay);
}

/** Whether `text`, the whole of what `overlay` shows, ends in its caret holder. */
export function endsInHolder(overlay: Element, text: string): boolean {
  return records.get(overlay)?.endsIn(text) ?? false;
}
