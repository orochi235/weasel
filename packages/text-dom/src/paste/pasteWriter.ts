/**
 * The text a paste walk writes, as runs: where blocks, cells, and breaks put
 * line breaks and tabs, and how white space collapses between the texts.
 */

import { isBoldWeight, isHardLineBreak, type StyledRun } from '@weasel-js/text';
import type { SpaceMode } from './pasteElements';
import { toRun, type StyleState } from '../domText/runStyle';

/** The run fields a paste keeps. Bold is read off the weight that renders: a run's own weight wins over its flag. */
function emphasis(text: string, style: StyleState): StyledRun {
  const read = toRun(text, style);
  const run: StyledRun = { text };
  if (read.fontWeight !== undefined ? isBoldWeight(read.fontWeight) : read.bold) run.bold = true;
  for (const key of ['italic', 'underline', 'strikethrough', 'overline'] as const) if (read[key]) run[key] = true;
  if (read.script) run.script = read.script;
  return run;
}

/** The hard breaks each mode reads as white space instead. */
const SPACE_BREAKS: Readonly<Record<SpaceMode, string>> = { collapse: '\n\f', breaks: '\f', spaces: '\n', keep: '' };

/** `data` as its lines, each with the hard break before it: none before the first. */
function splitLines(data: string, mode: SpaceMode): Array<{ brk: string; line: string }> {
  const lines: Array<{ brk: string; line: string }> = [];
  let from = 0;
  let brk = '';
  for (let i = 0; i < data.length; i++) {
    if (!isHardLineBreak(data.charCodeAt(i)) || SPACE_BREAKS[mode].includes(data[i]!)) continue;
    lines.push({ brk, line: data.slice(from, i) });
    brk = data[i]!;
    from = i + 1;
  }
  lines.push({ brk, line: data.slice(from) });
  return lines;
}

export interface PasteWriter {
  /** A text node's data, its white space treated as `mode` says. */
  text(data: string, style: StyleState, mode: SpaceMode): void;
  /** A `<br>`. */
  lineBreak(style: StyleState): void;
  /** The opening or close of a block. */
  boundary(): void;
  /** The opening of a table row. */
  openRow(): PasteRow;
  /** The runs written, once the walk is done. */
  finish(): StyledRun[];
}

export interface PasteRow {
  /** The opening of the row's next cell; the function returned closes it. */
  openCell(): () => void;
  close(): void;
}

/** A break that is not written yet, since what follows decides whether it draws. */
interface HeldBreak {
  readonly parts: Array<{ text: string; style: StyleState }>;
  /** Whether the markup kept it as text, which makes it the text's own: it stays, standing for its block's end. */
  readonly kept: boolean;
  /** Whether the line it ends is empty. Only a cell holds one of those, as a cell's last break draws nothing. */
  readonly blank: boolean;
}

/** The text of a table cell, or of all that is in none. */
interface Frame {
  /** The row a cell is in. */
  readonly row?: Row;
  written: boolean;
  /** Whether its current line has text. */
  onLine: boolean;
  /** Whether a block boundary asked for a line break before its next text. */
  line: boolean;
  held: HeldBreak | null;
}

interface Row {
  /** The frame the row is in. */
  readonly outer: Frame;
  cells: number;
  /** The tabs owed before its next text: one for each cell opened since its last. */
  tabs: number;
  written: boolean;
  /** Whether its last cell with text left the row on a line. */
  onLine: boolean;
  /** The style of a break in a cell holding nothing else, which a row with no text is a blank line for. */
  blank?: StyleState;
}

const openFrame = (row?: Row): Frame => ({ row, written: false, onLine: false, line: false, held: null });

/** What has to be written before `frame`'s next text, taken off it and whatever it is in. */
function takeLead(frame: Frame, style: StyleState): StyledRun[] {
  const { row, held } = frame;
  const lead: StyledRun[] = [];
  if (row && !frame.written) {
    lead.push(...takeLead(row.outer, style), emphasis('\t'.repeat(row.tabs), style));
    row.tabs = 0;
    row.written = true;
  }
  if (frame.line) lead.push(emphasis('\n', held?.parts[0]?.style ?? style));
  if (held) lead.push(...held.parts.map((part) => emphasis(part.text, part.style)));
  frame.written = true;
  frame.line = false;
  frame.held = null;
  return lead;
}

export function createPasteWriter(): PasteWriter {
  const runs: StyledRun[] = [];
  let frame = openFrame();
  /** Whether the text written last ends in a collapsed space. */
  let spaced = false;
  /** Whether a kept CR was the last thing written, which an LF makes one break with. */
  let afterCr = false;

  const write = (text: string, style: StyleState): void => {
    // Markup carries a no-break space where its source held a run of spaces; the plain text holds spaces.
    runs.push(...takeLead(frame, style), emphasis(text.replace(/\u00a0/g, ' '), style));
    frame.onLine = true;
    spaced = false;
    afterCr = false;
  };
  /** Ends the text before a break, a boundary, or a cell: a collapsed space that turned out to end its line draws
   *  nothing. */
  const endText = (): void => {
    const last = runs[runs.length - 1];
    if (spaced && last) last.text = last.text.slice(0, -1);
    spaced = false;
    afterCr = false;
  };
  /** Settles a break held after a line of text, now that its block has ended. */
  const endHeld = (): void => {
    const { held } = frame;
    if (held === null || held.blank) return;
    if (held.kept) runs.push(...held.parts.map((part) => emphasis(part.text, part.style)));
    else frame.onLine = true;
    frame.held = null;
  };
  /** A break after text ends that line; one on an empty line is a line of its own, unless it ends its cell. */
  const lineBreak = (brk: string, style: StyleState, kept: boolean): void => {
    if (afterCr && kept && brk === '\n') {
      if (frame.held) frame.held.parts.push({ text: brk, style });
      else runs.push(emphasis(brk, style));
      afterCr = false;
      return;
    }
    endText();
    const blank = !frame.onLine;
    if (blank && (kept || !frame.row)) write(brk, style);
    else {
      if (frame.held) runs.push(...takeLead(frame, style));
      frame.held = { parts: [{ text: brk, style }], kept, blank };
    }
    frame.onLine = false;
    afterCr = kept && brk === '\r';
  };
  const collapsed = (data: string, style: StyleState): void => {
    data.split(/[ \t\n\f]+/).forEach((word, i) => {
      // The space goes in with the text node that held it, as a browser draws it.
      if (i > 0 && frame.onLine && !spaced) { write(' ', style); spaced = true; }
      if (word.length > 0) write(word, style);
    });
  };
  const boundary = (): void => {
    endText();
    endHeld();
    frame.line ||= frame.onLine;
    frame.onLine = false;
  };

  const openCell = (row: Row): (() => void) => {
    endText();
    if (row.cells > 0) row.tabs += 1;
    row.cells += 1;
    // A cell follows the ones before it on their line, even where a block of theirs closed.
    row.onLine = row.written;
    const cell = openFrame(row);
    frame = cell;
    return () => {
      endText();
      endHeld();
      const blank = cell.held?.parts[0]?.style;
      if (blank !== undefined) {
        if (!cell.written) row.blank ??= blank;
        else if (cell.line) runs.push(emphasis('\n', blank));
      }
      if (cell.written) row.onLine = cell.onLine || cell.line || blank !== undefined;
      frame = row.outer;
    };
  };

  return {
    text(data, style, mode) {
      for (const { brk, line } of splitLines(data, mode)) {
        if (brk !== '') lineBreak(brk, style, true);
        if (line === '') continue;
        afterCr = false;
        if (mode === 'collapse' || mode === 'breaks') collapsed(line, style);
        // Tabs and line feeds draw as spaces where only spaces are kept.
        else write(mode === 'spaces' ? line.replace(/[\t\n]/g, ' ') : line, style);
      }
    },
    lineBreak: (style) => lineBreak('\n', style, false),
    boundary,
    openRow() {
      const row: Row = { outer: frame, cells: 0, tabs: 0, written: false, onLine: false };
      return {
        openCell: () => openCell(row),
        close() {
          if (row.written) frame.onLine = row.onLine;
          else if (row.blank) lineBreak('\n', row.blank, false);
        },
      };
    },
    finish() {
      endText();
      // A fragment can end mid-paragraph, so its end closes no block.
      if (frame.held) runs.push(...takeLead(frame, frame.held.parts[0]!.style));
      return runs;
    },
  };
}
