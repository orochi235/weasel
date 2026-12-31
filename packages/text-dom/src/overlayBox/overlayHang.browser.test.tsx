/**
 * The white space a line ends in, in a real browser: the canvas aligns each line on its ink and lets trailing spaces
 * and tabs hang past the aligned edge, before a line break and at the end of the text, so the overlay's hang pieces
 * have to take them out of the line, or the words jump as the edit opens and again as each space is typed.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { cssFontFamilyLoading, registerFont, registerFontOutlines, registerCanvasFont } from '@weasel-js/font';
import { layoutTextPose, type StyledRun, type TextStyle } from '@weasel-js/text';
import { domPositionToCharOffset, domToRuns, useTextEdit } from '@weasel-js/text-dom';
import type { TextEditScreenPose, UseTextEditReturn } from '../textEditTypes';
import { overlayReady } from '@weasel-js/text-dom/testing/overlayReady';
import metricsUrl from '../../../../assets/fonts/inter/inter.json?url';
import atlasUrl from '../../../../assets/fonts/inter/inter.png?url';
import ttfUrl from '../../../../assets/fonts/inter/inter.ttf?url';

const BOX = { x: 40, y: 40, width: 200, height: 120 };
const FONT_SIZE = 20;

interface Case {
  text: string;
  runs?: StyledRun[];
  style: TextStyle;
  pose?: Partial<TextEditScreenPose>;
  caret?: number;
}

let host: HTMLDivElement;
let root: Root;
let edit: UseTextEditReturn;
let mounted = 0;

const styleOf = (c: Case): TextStyle => ({ fontFamily: 'Inter', fontSize: FONT_SIZE, lineHeight: 1.2, ...c.style });

function Editor({ c }: { c: Case }) {
  edit = useTextEdit({
    container: host,
    getText: () => c.text,
    getRuns: () => c.runs,
    getStyle: () => ({ ...styleOf(c), caretColor: 'transparent' }),
    getScreenPose: (): TextEditScreenPose => ({ ...BOX, fontSize: FONT_SIZE, zoom: 1, ...c.pose }),
    setText: () => {},
  });
  const { startEdit } = edit;
  useEffect(() => { startEdit('n', { caret: c.caret ?? 0 }); }, [startEdit, c.caret]);
  return null;
}

const frame = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

async function open(c: Case): Promise<HTMLElement> {
  flushSync(() => root.render(createElement(Editor, { key: ++mounted, c })));
  const overlay = await overlayReady(host);
  await frame();
  return overlay;
}

type Extent = { left: number; right: number; top: number; bottom: number };

/** The screen box of each line's ink in the overlay: every character but spaces, tabs and breaks. */
function overlayInk(overlay: HTMLElement): Extent[] {
  const rows: Extent[] = [];
  const walker = document.createTreeWalker(overlay, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    for (let i = 0; i < node.length; i++) {
      if (/\s|\u200b/.test(node.data[i]!)) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const b = range.getBoundingClientRect();
      const row = rows.find((r) => Math.abs((r.top + r.bottom) / 2 - (b.top + b.bottom) / 2) < 4);
      if (row) Object.assign(row, { left: Math.min(row.left, b.left), right: Math.max(row.right, b.right) });
      else rows.push({ left: b.left, right: b.right, top: b.top, bottom: b.bottom });
    }
  }
  return rows.sort((a, b) => a.top - b.top);
}

/** The same off the canvas layout, at zoom 1. */
function canvasInk(c: Case): Array<{ left: number; right: number }> {
  const { laid, x } = layoutTextPose({ ...BOX, text: c.text, runs: c.runs, style: styleOf(c) });
  return laid.lines
    .map((line) => line.cells.filter((cell) => cell.drawsInk))
    .filter((cells) => cells.length > 0)
    .map((cells) => ({
      left: x + Math.min(...cells.map((cell) => cell.x)),
      right: x + Math.max(...cells.map((cell) => cell.x + cell.advance)),
    }));
}

function expectInk(got: Array<{ left: number; right: number }>, want: Array<{ left: number; right: number }>, what: string): void {
  expect(got, what).toHaveLength(want.length);
  got.forEach((line, i) => {
    expect(line.left, `${what}: line ${i} left`).toBeCloseTo(want[i]!.left, 0);
    expect(line.right, `${what}: line ${i} right`).toBeCloseTo(want[i]!.right, 0);
  });
}

function caret(overlay: HTMLElement): number {
  const sel = getSelection()!;
  return domPositionToCharOffset(overlay, sel.focusNode!, sel.focusOffset);
}

beforeAll(async () => {
  host = document.createElement('div');
  Object.assign(host.style, { position: 'fixed', left: '0px', top: '0px', width: '600px', height: '460px' });
  document.body.style.margin = '0';
  document.body.appendChild(host);
  root = createRoot(document.createElement('div'));
  await registerFont('Inter', {}, metricsUrl, atlasUrl);
  registerFontOutlines('Inter', {}, ttfUrl);
  await cssFontFamilyLoading('Inter');
  registerCanvasFont('Arial');
});

afterAll(() => {
  root.unmount();
  host.remove();
});

const ALIGNS = ['right', 'center'] as const;
const TEXTS: Array<[name: string, text: string]> = [
  ['spaces at the end of the text', 'Total   '],
  ['a tab at the end of the text', 'Total\t'],
  ['spaces before a line break', 'Total   \nab'],
  ['the longest line ending in spaces', 'Totals and more      \nab'],
  ['a shorter line ending in spaces', 'ab    \nTotals'],
  ['spaces on several lines', 'one  \ntwo   \nthree    '],
  ['a tab before a line break', 'Total\t\nab'],
  ['a line of nothing but spaces', 'ab\n    \ncd'],
];

describe('the white space a line ends in hangs past the aligned edge', () => {
  for (const align of ALIGNS) {
    for (const [name, text] of TEXTS) {
      it(`puts each line's ink where the canvas does, aligned ${align}, with ${name}`, async () => {
        const c: Case = { text, style: { align, wrap: false } };
        expectInk(overlayInk(await open(c)), canvasInk(c), text);
      });
    }
  }

  it('hangs a line\'s spaces split over several styled runs, and reads the runs back as they were', async () => {
    const runs: StyledRun[] = [{ text: 'Tot' }, { text: 'al  ', bold: true }, { text: ' \nab', italic: true }];
    const c: Case = { text: runs.map((r) => r.text).join(''), runs, style: { align: 'right', wrap: false } };
    const overlay = await open(c);
    expectInk(overlayInk(overlay), canvasInk(c), 'split runs');
    expect(overlay.querySelectorAll('[data-hang]')).toHaveLength(2);
    expect(domToRuns(overlay)).toEqual(runs);
  });

  it('reads plain text with hung spaces back as the same text', async () => {
    const overlay = await open({ text: 'Total   \nab  ', style: { align: 'right', wrap: false } });
    expect(domToRuns(overlay).map((r) => r.text).join('')).toBe('Total   \nab  ');
  });

  // A space after the words never moves them, however the overlay is set.
  const SETTINGS: Array<[name: string, style: TextStyle, pose?: Partial<TextEditScreenPose>, runs?: (t: string) => StyledRun[]]> = [
    ['read right to left', { align: 'left', direction: 'rtl' }],
    ['read right to left, centered', { align: 'center', direction: 'rtl' }],
    ['under an auto direction', { align: 'right', direction: 'auto' }],
    ['zoomed', { align: 'right' }, { zoom: 2 }],
    ['rotated', { align: 'right' }, { frame: [Math.cos(0.5), Math.sin(0.5), -Math.sin(0.5), Math.cos(0.5)] }],
    ['in a node that clips', { align: 'right' }, { clip: { top: 4, right: 4, bottom: 4, left: 4 } }],
    ['centered in a node that clips', { align: 'center' }, { clip: { top: 4, right: 4, bottom: 4, left: 4 } }],
    ['wrapped', { align: 'right', wrap: true }],
    ['in small caps', { align: 'right', fontVariantCaps: 'small-caps' }],
    ['in runs of mixed sizes', { align: 'right' }, undefined, (t) => [{ text: t.slice(0, 3), fontSize: 30 }, { text: t.slice(3) }]],
  ];
  for (const [name, style, pose, runsOf] of SETTINGS) {
    it(`keeps the ink where it was as spaces follow it, ${name}`, async () => {
      const at = async (text: string) => overlayInk(await open({ text, runs: runsOf?.(text), style: { wrap: false, ...style }, pose }));
      const bare = await at('Total\nab');
      for (const text of ['Total   \nab', 'Total\nab  ', 'Total\t\nab']) expectInk(await at(text), bare, JSON.stringify(text));
    });
  }

  it('keeps a right-to-left paragraph\'s ink where it was under an auto direction', async () => {
    const at = async (text: string) => overlayInk(await open({ text, style: { align: 'left', direction: 'auto', wrap: false } }));
    const bare = await at('שלום\nab');
    expectInk(await at('שלום   \nab  '), bare, 'hebrew');
  });
});

const UNDO = '{ControlOrMeta>}z{/ControlOrMeta}';
const REDO = '{ControlOrMeta>}{Shift>}z{/Shift}{/ControlOrMeta}';

describe('typing at the end of a hung line', () => {
  const style: TextStyle = { align: 'right', wrap: false };

  it('hangs spaces as they are typed, takes them in once a letter follows, and keeps the caret', async () => {
    const overlay = await open({ text: 'Total\nab', style, caret: 5 });
    const bare = overlayInk(overlay);
    await userEvent.keyboard('   ');
    await frame();
    expect(caret(overlay)).toBe(8);
    expect(overlay.querySelector('[data-hang]')?.textContent).toBe('   ');
    expectInk(overlayInk(overlay), bare, 'spaces typed');
    await userEvent.keyboard('{Backspace}');
    await frame();
    expect(caret(overlay)).toBe(7);
    expectInk(overlayInk(overlay), bare, 'one deleted');
    await userEvent.keyboard('x');
    await frame();
    expect(caret(overlay)).toBe(8);
    expect(overlay.querySelector('[data-hang]')).toBeNull();
    expect(domToRuns(overlay).map((r) => r.text).join('')).toBe('Total  x\nab');
    expectInk(overlayInk(overlay), canvasInk({ text: 'Total  x\nab', style }), 'a letter after them');
    await userEvent.keyboard(UNDO);
    await frame();
    expect(domToRuns(overlay).map((r) => r.text).join('')).toBe('Total  \nab');
    expectInk(overlayInk(overlay), bare, 'undone');
    await userEvent.keyboard(REDO);
    await frame();
    expect(domToRuns(overlay).map((r) => r.text).join('')).toBe('Total  x\nab');
    expectInk(overlayInk(overlay), canvasInk({ text: 'Total  x\nab', style }), 'redone');
  });

  it('hangs spaces typed at the end of the text, past nothing', async () => {
    const overlay = await open({ text: 'Total', style, caret: 5 });
    const bare = overlayInk(overlay);
    await userEvent.keyboard('  ');
    await frame();
    expect(caret(overlay)).toBe(7);
    expectInk(overlayInk(overlay), bare, 'spaces at the end');
  });

  it('leaves a composition alone until it ends, then hangs what it left', async () => {
    const overlay = await open({ text: 'Total  ', style, caret: 7 });
    const piece = overlay.querySelector('[data-hang]')!;
    overlay.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    (piece.firstChild as Text).appendData('k');
    overlay.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true, inputType: 'insertCompositionText', data: 'k' }));
    expect(piece.isConnected && piece.textContent).toBe('  k');
    (piece.firstChild as Text).deleteData(2, 1);
    getSelection()!.collapse(piece.firstChild, 2);
    overlay.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '' }));
    await frame();
    expect(domToRuns(overlay).map((r) => r.text).join('')).toBe('Total  ');
    expect(overlay.querySelector('[data-hang]')?.textContent).toBe('  ');
    expectInk(overlayInk(overlay), canvasInk({ text: 'Total  ', style }), 'after the composition');
  });
});
