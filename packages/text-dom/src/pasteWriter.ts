/**
 * The text a paste walk writes, as runs: where blocks, cells, and breaks put
 * line breaks and tabs, and how white space collapses between the texts.
 */

import { isBoldWeight, type StyledRun } from '@weasel-js/text';
import { isFirstCell, type SpaceMode } from './pasteElements';
import { toRun, type StyleState } from './runStyle';

/** The run fields a paste keeps. Bold is read off the weight that renders: a run's own weight wins over its flag. */
function emphasis(text: string, style: StyleState): StyledRun {
  const read = toRun(text, style);
  const run: StyledRun = { text };
  if (read.fontWeight !== undefined ? isBoldWeight(read.fontWeight) : read.bold) run.bold = true;
  for (const key of ['italic', 'underline', 'strikethrough', 'overline'] as const) if (read[key]) run[key] = true;
  if (read.script) run.script = read.script;
  return run;
}

export interface PasteWriter {
  /** A text node's data, its white space treated as `mode` says. */
  text(data: string, style: StyleState, mode: SpaceMode): void;
  /** A `<br>`. */
  lineBreak(style: StyleState): void;
  /** The opening or close of a block. */
  boundary(node: HTMLElement): void;
  /** The opening of a table row; the function returned closes it. */
  openRow(): () => void;
  /** The opening of a table cell. */
  openCell(cell: HTMLElement): void;
  /** The runs written, once the walk is done. */
  finish(): StyledRun[];
}

export function createPasteWriter(): PasteWriter {
  const runs: StyledRun[] = [];
  /** What has to precede the next text: a line break a block boundary asked for, a tab per cell boundary. */
  let gap = { line: false, tabs: 0 };
  /** Whether the current line has text on it, and whether that text ends in a collapsed space. */
  let onLine = false;
  let spaced = false;
  /** Whether the innermost open table row has written text, and the cell opened since text was last written. */
  let rowWritten = false;
  let freshCell: HTMLElement | null = null;
  /** A break that ended a line of text, held until what follows says whether it ends its block. A `<br>` that
   *  does draws nothing; a line feed the markup kept is the text's own and stays, standing for the block's end. */
  let held: { style: StyleState, feed: boolean } | null = null;
  const flushHeld = (): void => {
    if (held !== null) runs.push(emphasis('\n', held.style));
    held = null;
  };

  const write = (text: string, style: StyleState): void => {
    flushHeld();
    const lead = (gap.line && runs.length > 0 ? '\n' : '') + '\t'.repeat(gap.tabs);
    // Markup carries a no-break space where its source held a run of spaces; the plain text holds spaces.
    runs.push(emphasis(lead + text.replace(/ /g, ' '), style));
    gap = { line: false, tabs: 0 };
    onLine = true;
    spaced = false;
    rowWritten = true;
    freshCell = null;
  };
  /** A collapsed space that turned out to end its line draws nothing. */
  const trimSpace = (): void => {
    const last = runs[runs.length - 1];
    if (spaced && last) last.text = last.text.slice(0, -1);
    spaced = false;
  };
  const endHeld = (): void => {
    if (held === null) return;
    if (held.feed) { flushHeld(); return; }
    held = null;
    onLine = true;
  };
  /** A break after text ends that line; one on an empty line is a line of its own. */
  const lineBreak = (style: StyleState, feed: boolean): void => {
    trimSpace();
    if (onLine) held = { style, feed };
    else write('\n', style);
    onLine = false;
  };
  const collapsed = (data: string, style: StyleState): void => {
    data.split(/[ \t\n\f]+/).forEach((word, i) => {
      // The space goes in with the text node that held it, as a browser draws it.
      // A cell's text opens after its tab, as a line's does after its start.
      if (i > 0 && onLine && !spaced && gap.tabs === 0) { write(' ', style); spaced = true; }
      if (word.length > 0) write(word, style);
    });
  };

  return {
    text(data, style, mode) {
      if (mode === 'spaces') {
        // Tabs and line breaks draw as spaces here.
        if (data.length > 0) write(data.replace(/[\t\n]/g, ' '), style);
      } else if (mode === 'keep') {
        data.split('\n').forEach((line, i) => {
          if (i > 0) lineBreak(style, true);
          if (line.length > 0) write(line, style);
        });
      } else if (mode === 'breaks') {
        data.split('\n').forEach((line, i) => {
          if (i > 0) lineBreak(style, true);
          collapsed(line, style);
        });
      } else collapsed(data, style);
    },
    lineBreak: (style) => lineBreak(style, false),
    boundary(node) {
      trimSpace();
      endHeld();
      // A block opening a cell starts no line: the cell's tab already set it apart.
      if (freshCell !== null && freshCell.contains(node)) return;
      gap = { line: gap.line || onLine, tabs: 0 };
      onLine = false;
    },
    openRow() {
      // A table nested in a cell has rows of its own, and its text is the enclosing row's too.
      const outer = rowWritten;
      rowWritten = false;
      return () => { rowWritten ||= outer; };
    },
    /** A row's first cell starts its line; a later one follows the cells before it, after a tab, even where a
     *  block of theirs closed. */
    openCell(cell) {
      if (isFirstCell(cell)) return;
      trimSpace();
      endHeld();
      if (rowWritten) { gap.line = false; onLine = true; }
      gap.tabs += 1;
      freshCell = cell;
    },
    finish() {
      trimSpace();
      // A fragment can end mid-paragraph, so its end closes no block.
      flushHeld();
      return runs;
    },
  };
}
