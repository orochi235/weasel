/**
 * A Mermaid kanban board as a one-page document: one pool whose lanes run
 * along `x`, a lane per column, and each card a node in its column's lane,
 * its text wrapped into label rows and its metadata as `field` rows.
 */
import type { DataContainer, DataNode, Row } from '@weasel-js/diagram';
import { freshId, Warnings } from '@weasel-js/registry';
import type { ImportResult } from '../../document';
import { IdMint, decodeEntities, graphPage } from '../../graphRead';
import { PAGE_MARGIN } from '../../pageLayout';
import { lineError } from '../../lineError';
import { readPageName } from '../common/lines';
import { wrapped } from '../common/text';
import { parseKanban } from './parse';

/** A card's width, and a column's: wide enough for one card, so cards stack down it. */
export const CARD_WIDTH = 180;
export const COLUMN_WIDTH = 220;
/** A card's text wraps at this many characters. */
export const CARD_WRAP = 26;
/** The pool's id, unless a card or column already has it. */
export const BOARD_ID = 'board';
/** The ids a column and a card giving none read as: a column numbered by its place among them, a card by its place
 *  among those giving none, each moved on past an id the board names. */
/** The bases of the ids an unnamed column and card are given. */
export const COLUMN = 'column';
export const CARD = 'card';

/** Room above a column's first card (the pool's header and the lane's), below each card, and a card's row height,
 *  for sizing the board to hold its longest column before the cards are measured. */
const HEADERS = 72;
const GAP = 12;
const ROW = 18;

/** A card's text rows from its text as written: wrapped, and where `<br>` breaks it, each line wrapped on its own, a
 *  blank one kept as a blank row. */
export function cardLabels(text: string): string[] {
  const lines = text.split(/<br\s*\/?>/i).map((l) => decodeEntities(l, true));
  if (lines.length === 1) return wrapped(lines[0]!, CARD_WRAP);
  return lines.flatMap((l) => {
    const rows = wrapped(l, CARD_WRAP);
    return rows.length > 0 ? rows : [''];
  });
}

/** Whether a card's text rows read back as they are ({@link cardLabels}) when written a line each, joined by `<br>`:
 *  none longer than the wrap or with spaces it would trim, and no sole blank row, which one line cannot hold. */
export function rowsFit(rows: readonly string[]): boolean {
  const back = rows.length === 1 ? wrapped(rows[0]!, CARD_WRAP) : rows.flatMap((r) => {
    const w = wrapped(r, CARD_WRAP);
    return w.length > 0 ? w : [''];
  });
  return back.length === rows.length && back.every((r, k) => r === rows[k]);
}

/** Whether a card's text rows are what wrapping them joined by spaces gives back, so they need no `<br>`. */
export const rowsWrapAsIs = (rows: readonly string[]): boolean => {
  const w = wrapped(rows.join(' '), CARD_WRAP);
  return w.length === rows.length && w.every((r, k) => r === rows[k]);
};

/** A card's rows: its text rows ({@link cardLabels}), then a `field` row per metadata pair. */
export const cardRows = (text: string, meta: readonly [string, string][]): Row[] => [
  ...cardLabels(text).map((t): Row => ({ kind: 'label', text: t })),
  ...meta.map(([label, value]): Row => ({ kind: 'field', label, value })),
];

/** Reads a Mermaid kanban board into a one-page document of `notation` `'kanban'`. Throws, naming the line, on text
 *  that is not one, or on an id two items share. */
export function readKanban(text: string): ImportResult {
  const { source, columns } = parseKanban(text);
  const warnings = new Warnings();
  const ids = new Set<string>();
  const claim = (id: string, line: number) => {
    if (ids.has(id)) throw lineError('Mermaid', line, `"${id}" names two items`);
    ids.add(id);
    return id;
  };
  const mint = new IdMint(columns.flatMap((c) => [c.id, ...c.cards.map((card) => card.id)]).filter((id) => id !== undefined));
  const nodes: DataNode[] = [];
  let tallest = 0;
  const lanes = columns.map((c, i) => {
    const lane = claim(c.id ?? mint.next(COLUMN, i + 1), c.line);
    let height = 0;
    const members = c.cards.map((card) => {
      const id = claim(card.id ?? mint.next(CARD), card.line);
      const rows = cardRows(card.text, card.meta);
      nodes.push({ id, rows, width: CARD_WIDTH });
      height += rows.length * ROW + 16 + GAP;
      return id;
    });
    tallest = Math.max(tallest, height);
    if (c.meta.length > 0) warnings.add('Mermaid kanban column metadata was dropped.');
    return { id: lane, label: decodeEntities(c.text, true), size: COLUMN_WIDTH, laidOut: COLUMN_WIDTH, ...(members.length > 0 ? { members } : {}) };
  });
  const board = freshId(BOARD_ID, ids, { from: 2, bare: true });
  const name = readPageName(source, warnings);
  const size = { width: COLUMN_WIDTH * Math.max(1, lanes.length), height: HEADERS + GAP + tallest };
  const pool: DataContainer = {
    id: board, role: 'pool', axis: 'x', lanes, ...(name !== undefined ? { label: name } : {}),
    box: { x: PAGE_MARGIN, y: PAGE_MARGIN, ...size }, laidOut: size,
  };
  const page = graphPage({ ...(name !== undefined ? { name } : {}), nodes, edges: [], containers: [pool] });
  return { document: { pages: [{ ...page, notation: 'kanban' }] }, warnings: warnings.all() };
}
