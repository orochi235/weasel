/**
 * Undo inside the edit overlay with real keys in a real browser, where Chromium clears its own undo stack as soon
 * as a script writes the overlay: the overlay's own history answers Mod+Z instead.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { registerCanvasFont } from '@weasel-js/font';
import type { StyledRun, TextStyle } from '@weasel-js/text';
import { useTextEdit } from '@weasel-js/text-dom';
import type { TextEditCommit, TextEditScreenPose, UseTextEditReturn } from '../textEditTypes';
import { overlayReady } from '@weasel-js/text-dom/testing/overlayReady';

const BOX = { x: 20, y: 20, width: 120, height: 200 };
const FONT_SIZE = 20;

interface Case {
  text: string;
  runs?: StyledRun[];
  caret: number | 'all';
  style?: TextStyle;
  pose?: Partial<TextEditScreenPose>;
}

let host: HTMLDivElement;
let root: Root;
let edit: UseTextEditReturn;
let commits: TextEditCommit[] = [];
let mounted = 0;

function Editor({ c }: { c: Case }) {
  edit = useTextEdit({
    container: host,
    getText: () => c.text,
    getRuns: () => c.runs,
    getStyle: () => ({ fontFamily: 'Arial', fontSize: FONT_SIZE, lineHeight: 1.2, caretColor: 'transparent', ...c.style }),
    getScreenPose: (): TextEditScreenPose => ({ ...BOX, fontSize: FONT_SIZE, zoom: 1, ...c.pose }),
    onChange: (_id, e) => { commits.push(e); },
  });
  const { startEdit } = edit;
  useEffect(() => { startEdit('n', { caret: c.caret }); }, [startEdit, c.caret]);
  return null;
}

async function open(c: Case): Promise<HTMLElement> {
  commits = [];
  flushSync(() => root.render(createElement(Editor, { key: ++mounted, c })));
  return overlayReady(host);
}

const centerOf = (el: Element): [x: number, y: number] => {
  const r = el.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2];
};

/** How long a press on selected text is held before it moves. Chromium on a Mac takes a press that moves within 150 ms
 *  as the start of a new selection, not as a drag of the text. */
const TEXT_DRAG_HOLD_MS = 400;

/** Drag the selected text in `from` onto `to` with the real mouse. */
async function dragText(from: Element, to: Element): Promise<void> {
  const [start, end] = [centerOf(from), centerOf(to)];
  await commands.pointer([{ to: start }, { down: true }]);
  await new Promise((done) => setTimeout(done, TEXT_DRAG_HOLD_MS));
  await commands.pointer([{ to: [(start[0] + end[0]) / 2, end[1]] }, { to: end }, { up: true }]);
}

function committed(): TextEditCommit {
  flushSync(() => edit.commitEdit());
  expect(commits).toHaveLength(1);
  return commits[0];
}

beforeAll(() => {
  host = document.createElement('div');
  Object.assign(host.style, { position: 'fixed', left: '0px', top: '0px', width: '400px', height: '460px' });
  document.body.style.margin = '0';
  document.body.appendChild(host);
  root = createRoot(document.createElement('div'));
  registerCanvasFont('Arial');
});

afterAll(() => {
  root.unmount();
  host.remove();
});

const UNDO = '{ControlOrMeta>}z{/ControlOrMeta}';
const REDO = '{ControlOrMeta>}{Shift>}z{/Shift}{/ControlOrMeta}';

describe('undo inside the edit overlay', () => {
  it('takes back a restyle, then what was typed before it', async () => {
    const overlay = await open({ text: 'abc', caret: 3 });
    await userEvent.keyboard('d');
    await userEvent.keyboard('{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}{ControlOrMeta>}b{/ControlOrMeta}');
    expect(overlay.querySelector('span[style*="700"]')?.textContent).toBe('cd');
    await userEvent.keyboard(UNDO);
    expect(overlay.querySelector('span[style*="700"]')).toBeNull();
    expect(window.getSelection()!.toString()).toBe('cd');
    await userEvent.keyboard(UNDO);
    expect(overlay.textContent).toBe('abc');
    flushSync(() => edit.commitEdit());
    expect(commits).toEqual([]);
  });

  it('redoes what it undid', async () => {
    await open({ text: 'abc', caret: 3 });
    await userEvent.keyboard('{ControlOrMeta>}b{/ControlOrMeta}XY');
    await userEvent.keyboard(UNDO);
    await userEvent.keyboard(REDO);
    expect(committed().runs).toEqual([{ text: 'abc' }, { text: 'XY', bold: true }]);
  });
});

describe('undo across a drag within the edit overlay', () => {
  it('hears the drop ahead of the two inputs the move makes, and undoes the move as one step', async () => {
    const overlay = await open({ text: 'ab cd', runs: [{ text: 'ab', bold: true }, { text: ' cd' }], caret: 'all' });
    const [moved, rest] = Array.from(overlay.querySelectorAll<HTMLElement>('[data-run]'));
    window.getSelection()!.selectAllChildren(moved!);
    const order: string[] = [];
    const note = (e: Event) => order.push(e.type === 'beforeinput' ? (e as InputEvent).inputType : e.type);
    overlay.addEventListener('drop', note);
    overlay.addEventListener('beforeinput', note);
    await dragText(moved!, rest!);
    overlay.removeEventListener('drop', note);
    overlay.removeEventListener('beforeinput', note);
    expect(order).toEqual(['drop', 'deleteByDrag', 'insertFromDrop']);
    expect(overlay.textContent).not.toBe('ab cd');
    await userEvent.keyboard(UNDO);
    expect(overlay.textContent).toBe('ab cd');
  });
});
