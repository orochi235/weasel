/** The ids a sequence's parts have under their root. */

/** What a part's id opens with: what it draws, or for a text, a tab, or a cross, what it belongs to. */
export type SeqPartPrefix = 'head' | 'life' | 'destroy' | 'act' | 'msg' | 'note' | 'frag' | 'box';

const ESCAPED: Readonly<Record<string, string>> = { '%': '%25', '/': '%2F' };

/** `id` with no `/` in it, distinct for every id; one holding neither `/` nor `%` is itself. */
export const escapeSeqId = (id: string): string => id.replace(/[%/]/g, (c) => ESCAPED[c]!);

/**
 * The id under its root of the part drawn for `id`, a participant's, step's, or box's (`msg:m1`), or for an activation
 * bar its number, with `suffix` for a part beside it (`/text`). `id` is escaped, so no two parts share one: the text of
 * message `m1` is `msg:m1/text`, and a message `m1/text` is `msg:m1%2Ftext`.
 */
export const seqPartId = (prefix: SeqPartPrefix, id: string | number, suffix = ''): string =>
  `${prefix}:${escapeSeqId(String(id))}${suffix}`;
