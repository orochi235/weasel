/**
 * The text a paste walk writes, as runs: where blocks, cells, and breaks put
 * line breaks and tabs, and how white space collapses between the texts.
 */

import { isBoldWeight, isHardLineBreak, type StyledRun } from '@weasel-js/text';
import type { SpaceMode } from './pasteElements';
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
  /** The opening of a table row; the function returned closes it. */
  openRow(): () => void;
  /** The opening of a table cell after its row's first; the function returned closes it. */
  openCell(): () => void;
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
  /** Whether the innermost open table row has written text, and whether a cell is open that has none yet. */
  let rowWritten = false;
  let freshCell = false;
  /** A break that ended a line of text, held until what follows says whether it ends its block. A `<br>` that
   *  does draws nothing; a hard break the markup kept is the text's own and stays, standing for the block's end. */
  let held: { runs: StyledRun[], kept: boolean } | null = null;
  /** Whether a kept CR was the last thing written, which an LF makes one break with. */
  let afterCr = false;
  const flushHeld = (): void => {
    if (held !== null) runs.push(...held.runs);
    held = null;
  };

  const write = (text: string, style: StyleState): void => {
    flushHeld();
    afterCr = false;
    const lead = (gap.line && runs.length > 0 ? '\n' : '') + '\t'.repeat(gap.tabs);
    // Markup carries a no-break space where its source held a run of spaces; the plain text holds spaces.
    runs.push(emphasis(lead + text.replace(/ /g, ' '), style));
    gap = { line: false, tabs: 0 };
    onLine = true;
    spaced = false;
    rowWritten = true;
    freshCell = false;
  };
  /** A collapsed space that turned out to end its line draws nothing. */
  const trimSpace = (): void => {
    const last = runs[runs.length - 1];
    if (spaced && last) last.text = last.text.slice(0, -1);
    spaced = false;
  };
  const endHeld = (): void => {
    if (held === null) return;
    if (held.kept) { flushHeld(); return; }
    held = null;
    onLine = true;
  };
  /** A break after text ends that line; one on an empty line is a line of its own. */
  const lineBreak = (brk: string, style: StyleState, kept: boolean): void => {
    if (afterCr && kept && brk === '\n') {
      (held?.runs ?? runs).push(emphasis(brk, style));
      afterCr = false;
      return;
    }
    trimSpace();
    if (onLine) held = { runs: [emphasis(brk, style)], kept };
    else write(brk, style);
    onLine = false;
    afterCr = kept && brk === '\r';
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
    boundary() {
      afterCr = false;
      trimSpace();
      endHeld();
      // A block opening a cell starts no line: the cell's tab already set it apart.
      if (freshCell) return;
      gap = { line: gap.line || onLine, tabs: 0 };
      onLine = false;
    },
    openRow() {
      // A table nested in a cell has rows of its own, and its text is the enclosing row's too.
      const outer = rowWritten;
      rowWritten = false;
      return () => { rowWritten ||= outer; };
    },
    /** A cell follows the ones before it after a tab, even where a block of theirs closed. */
    openCell() {
      afterCr = false;
      trimSpace();
      endHeld();
      if (rowWritten) { gap.line = false; onLine = true; }
      gap.tabs += 1;
      freshCell = true;
      return () => { freshCell = false; };
    },
    finish() {
      trimSpace();
      // A fragment can end mid-paragraph, so its end closes no block.
      flushHeld();
      return runs;
    },
  };
}
