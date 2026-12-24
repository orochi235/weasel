/**
 * An edit on a canvas mounted in an open shadow root, in a real browser, where the document's selection names the
 * root's host and only the root knows where the caret is.
 */
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { registerCanvasFont } from '@weasel-js/font';
import { useTextEdit } from '@weasel-js/text-dom';
import type { TextEditCommit, UseTextEditReturn } from './textEditTypes';
import { overlayReady } from '@weasel-js/text-dom/testing/overlayReady';

registerCanvasFont('Arial');

let root: Root | undefined;
let host: HTMLElement | undefined;
let edit: UseTextEditReturn;
let commits: TextEditCommit[] = [];

afterEach(() => {
  root?.unmount();
  host?.remove();
});

function Editor({ container }: { container: HTMLElement }) {
  edit = useTextEdit({
    container,
    getText: () => 'ab',
    getRuns: () => [{ text: 'a', bold: true }, { text: 'b' }],
    getStyle: () => ({ fontFamily: 'Arial', fontSize: 20 }),
    getScreenPose: () => ({ x: 20, y: 20, width: 200, height: 40, fontSize: 20, zoom: 1 }),
    onChange: (_id, e) => { commits.push(e); },
  });
  const { startEdit } = edit;
  useEffect(() => { startEdit('n', { caret: 1 }); }, [startEdit]);
  return null;
}

async function open(): Promise<void> {
  commits = [];
  host = document.createElement('div');
  document.body.appendChild(host);
  const container = document.createElement('div');
  host.attachShadow({ mode: 'open' }).appendChild(container);
  root = createRoot(document.createElement('div'));
  flushSync(() => root!.render(createElement(Editor, { container })));
  await overlayReady(container);
}

it('reads the caret and types there in the style armed at it', async () => {
  await open();
  expect(edit.selection).toEqual({ start: 1, end: 1 });
  flushSync(() => edit.applyStyleToSelection({ italic: true }));
  await userEvent.keyboard('XY');
  await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
  await expect.poll(() => edit.selection).toEqual({ start: 2, end: 3, backward: true });
  flushSync(() => edit.commitEdit());
  expect(commits.map((c) => c.runs)).toEqual([[{ text: 'a', bold: true }, { text: 'XY', bold: true, italic: true }, { text: 'b' }]]);
});
