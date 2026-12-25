/**
 * Unwrapped text aligned right or centered, edited in a real browser: the canvas aligns each line on its ink and lets
 * trailing spaces and tabs hang past the aligned edge, so the overlay has to as well, both before a line break and at
 * the end of the text, or the words jump as the edit opens and again as each space is typed.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { cssFontFamilyLoading, registerFont, registerFontOutlines, registerCanvasFont } from '@weasel-js/font';
import { layoutTextPose, type TextStyle } from '@weasel-js/text';
import { useTextEdit } from '@weasel-js/text-dom';
import type { TextEditScreenPose } from './textEditTypes';
import { overlayReady } from '@weasel-js/text-dom/testing/overlayReady';
import metricsUrl from '../../../assets/fonts/inter/inter.json?url';
import atlasUrl from '../../../assets/fonts/inter/inter.png?url';
import ttfUrl from '../../../assets/fonts/inter/inter.ttf?url';

const BOX = { x: 40, y: 40, width: 200, height: 120 };
const FONT_SIZE = 20;

interface Case {
  text: string;
  style: TextStyle;
  pose?: Partial<TextEditScreenPose>;
}

let host: HTMLDivElement;
let root: Root;
let mounted = 0;

const styleOf = (c: Case): TextStyle => ({ fontFamily: 'Inter', fontSize: FONT_SIZE, lineHeight: 1.2, ...c.style });

function Editor({ c }: { c: Case }) {
  const { startEdit } = useTextEdit({
    container: host,
    getText: () => c.text,
    getStyle: () => ({ ...styleOf(c), caretColor: 'transparent' }),
    getScreenPose: (): TextEditScreenPose => ({ ...BOX, fontSize: FONT_SIZE, zoom: 1, ...c.pose }),
    setText: () => {},
  });
  useEffect(() => { startEdit('n', { caret: 0 }); }, [startEdit]);
  return null;
}

async function open(c: Case): Promise<HTMLElement> {
  flushSync(() => root.render(createElement(Editor, { key: ++mounted, c })));
  return overlayReady(host);
}

/** The screen extent of each line's ink in the overlay: every character but spaces, tabs and breaks. */
function overlayInk(overlay: HTMLElement): Array<{ left: number; right: number }> {
  const boxes: DOMRect[] = [];
  const walker = document.createTreeWalker(overlay, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? '';
    for (let i = 0; i < text.length; i++) {
      if (/\s/.test(text[i]!)) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      boxes.push(range.getBoundingClientRect());
    }
  }
  const rows = new Map<number, { left: number; right: number }>();
  for (const b of boxes) {
    const key = Math.round(b.top);
    const row = rows.get(key);
    rows.set(key, row ? { left: Math.min(row.left, b.left), right: Math.max(row.right, b.right) } : { left: b.left, right: b.right });
  }
  return [...rows.entries()].sort(([a], [b]) => a - b).map(([, r]) => r);
}

/** The same off the canvas layout, at zoom 1. */
function canvasInk(c: Case): Array<{ left: number; right: number }> {
  const { laid, x } = layoutTextPose({ ...BOX, text: c.text, style: styleOf(c) });
  return laid.lines
    .map((line) => line.cells.filter((cell) => cell.drawsInk))
    .filter((cells) => cells.length > 0)
    .map((cells) => ({
      left: x + Math.min(...cells.map((cell) => cell.x)),
      right: x + Math.max(...cells.map((cell) => cell.x + cell.advance)),
    }));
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
  ['spaces before a line break', 'Total   \nab'],
  ['the longest line ending in spaces', 'Totals and more      \nab'],
  ['spaces on several lines', 'one  \ntwo   \nthree    '],
  ['a tab before a line break', 'Total\t\nab'],
];

describe('unwrapped text aligned past its trailing spaces', () => {
  for (const align of ALIGNS) {
    for (const [name, text] of TEXTS) {
      it(`puts each line's ink where the canvas does, aligned ${align}, with ${name}`, async () => {
        const c: Case = { text, style: { align, wrap: false } };
        const got = overlayInk(await open(c));
        const want = canvasInk(c);
        expect(got).toHaveLength(want.length);
        got.forEach((line, i) => {
          expect(line.left, `line ${i} left`).toBeCloseTo(want[i]!.left, 0);
          expect(line.right, `line ${i} right`).toBeCloseTo(want[i]!.right, 0);
        });
      });
    }
  }

  // A space typed after the words never moves them, however the overlay is set.
  const SETTINGS: Array<[name: string, style: TextStyle, pose?: Partial<TextEditScreenPose>]> = [
    ['read right to left', { align: 'left', direction: 'rtl' }],
    ['zoomed', { align: 'right' }, { zoom: 2 }],
    ['in a node that clips', { align: 'right' }, { clip: { top: 4, right: 4, bottom: 4, left: 4 } }],
    ['centered in a node that clips', { align: 'center' }, { clip: { top: 4, right: 4, bottom: 4, left: 4 } }],
  ];
  for (const [name, style, pose] of SETTINGS) {
    it(`keeps the ink where it was as spaces follow it, ${name}`, async () => {
      const at = async (text: string) => overlayInk(await open({ text, style: { ...style, wrap: false }, pose }));
      const bare = await at('Total\nab');
      for (const text of ['Total   \nab', 'Total\nab  ', 'Total\t\nab']) {
        const spaced = await at(text);
        expect(spaced).toHaveLength(bare.length);
        spaced.forEach((line, i) => {
          expect(line.left, `${JSON.stringify(text)} line ${i}`).toBeCloseTo(bare[i]!.left, 0);
          expect(line.right, `${JSON.stringify(text)} line ${i}`).toBeCloseTo(bare[i]!.right, 0);
        });
      }
    });
  }
});
