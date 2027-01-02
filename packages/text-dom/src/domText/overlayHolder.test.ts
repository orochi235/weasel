import { beforeEach, expect, it } from 'vitest';
import { DEFAULT_TEXT_STYLE, runsToPlainText, type RunStylePatch } from '@weasel-js/text';
import { domToRuns, runsToDom } from './domRuns';
import { createOverlayEdits } from '../textEntry/overlayEdits';
import { sourceText } from './overlayBreaks';
import { seedOverlay } from '../textEntry/overlaySeed';
import { createHolderRecord } from './overlayHolder';
import { readSelectionOffsets, selectOffsets, selectShown } from './overlaySelection';

/** An open edit of `text`, whose native inputs are `input`'s to make: jsdom makes none. */
function open(text: string, armed: RunStylePatch = {}) {
  const overlay = document.createElement('div');
  overlay.setAttribute('contenteditable', 'true');
  document.body.append(overlay);
  const holder = seedOverlay(overlay, text, undefined, DEFAULT_TEXT_STYLE);
  const { history, typing } = createOverlayEdits(overlay, {
    holder,
    pending: () => armed,
    base: () => DEFAULT_TEXT_STYLE,
    lastRange: () => null,
    nodeStyle: () => null,
    restyle: () => DEFAULT_TEXT_STYLE,
    follow: () => {},
    dropPending: () => {},
    publishRange: () => {},
    sendDraft: () => {},
  });
  const send = (inputType: string, init: InputEventInit = {}): boolean => {
    const ev = new InputEvent('beforeinput', { inputType, cancelable: true, ...init });
    if (init.dataTransfer) Object.defineProperty(ev, 'dataTransfer', { value: init.dataTransfer });
    typing.onBeforeInput(ev);
    return !ev.defaultPrevented;
  };
  return {
    overlay, history,
    select: (start: number, end = start) => { selectOffsets(overlay, { start, end }); },
    /** The user selects what the overlay shows, which can take in the caret holder. */
    drag: (start: number, end: number) => { selectShown(overlay, { start, end }); },
    send,
    /** The browser makes an input over the selection, leaving `left` with the caret at its end. */
    native(inputType: string, left: string, data: string | null = null) {
      expect(send(inputType, { data })).toBe(true);
      overlay.textContent = left;
      selectOffsets(overlay, { start: left.length, end: left.length });
      typing.onInput(new InputEvent('input', { inputType, data }));
    },
    paste: (html: string, plain: string) => {
      const data: Record<string, string> = { 'text/html': html, 'text/plain': plain };
      return send('insertFromPaste', { dataTransfer: { getData: (t: string) => data[t] ?? '' } as DataTransfer });
    },
    /** What the edit would commit. */
    own: () => runsToPlainText(holder.trim(domToRuns(overlay))),
    crStandIn: () => overlay.querySelector('[data-break="d"]')?.textContent,
  };
}

beforeEach(() => { document.body.innerHTML = ''; });

it('keeps a pasted trailing break when only the holder after it is deleted', () => {
  const e = open('x');
  e.select(0, 1);
  e.paste('', 'a\n');
  expect([sourceText(e.overlay), e.own()]).toEqual(['a\n\n', 'a\n']);
  e.drag(2, 3);
  e.native('deleteContentBackward', 'a\n');
  expect(e.own()).toBe('a\n');
});

it('saves the one break typed where the node had two', () => {
  const e = open('a\n\n');
  e.select(0, 3);
  e.paste('', 'a');
  e.select(1);
  e.native('insertLineBreak', 'a\n\n');
  expect(e.own()).toBe('a\n');
});

it('draws a CR and the line feed pasted after it as one break', () => {
  const e = open('a\rb');
  e.select(2, 3);
  e.paste('', '\n');
  expect(e.own()).toBe('a\r\n');
  expect(e.crStandIn()).toBe('\u200b');
  expect(sourceText(e.overlay)).toBe('a\r\n\n');
});

it('draws a CRLF pasted from an overlay\'s own markup as one break', () => {
  const copied = document.createElement('div');
  runsToDom([{ text: 'x\r\n' }], copied);
  const e = open('a');
  e.select(1);
  e.paste(`<span style="white-space: pre">${copied.innerHTML}</span>`, 'x\n');
  expect(e.own()).toBe('ax\r\n');
  expect(e.crStandIn()).toBe('\u200b');
});

it('draws a CR and the line feed typed after it in an armed style as one break', () => {
  const e = open('a\rb', { bold: true });
  e.drag(2, 3);
  e.native('deleteContentBackward', 'a\r');
  runsToDom([{ text: 'a\r' }], e.overlay);
  e.select(2);
  expect(e.send('insertLineBreak')).toBe(false);
  expect(e.own()).toBe('a\r\n');
  expect(e.crStandIn()).toBe('\u200b');
});

it('leaves the holder out of text pasted past it', () => {
  const e = open('a');
  e.select(1);
  e.native('insertLineBreak', 'a\n\n');
  e.select(3);
  e.paste('', 'b');
  expect([sourceText(e.overlay), e.own()]).toEqual(['a\nb', 'a\nb']);
});

it('keeps an authored break the browser typed another before, which it adds no holder to', () => {
  const e = open('one\n');
  e.select(3);
  e.native('insertLineBreak', 'one\n\n');
  expect(e.own()).toBe('one\n\n');
});

it('puts back a seeded trailing break on undo', () => {
  const e = open('a\n');
  e.select(2);
  e.native('insertText', 'a\nx', 'x');
  e.history.undo();
  expect(e.own()).toBe('a\n');
});

it('keeps the authored break when an edit settles without input', () => {
  const holder = createHolderRecord();
  holder.set('null\n', false);
  holder.settle('null\n');
  expect(holder.endsIn('null\n')).toBe(false);
});

it('selects only authored text when a caret holder follows the final break', () => {
  const e = open('a');
  e.select(1);
  e.native('insertLineBreak', 'a\n\n');
  e.drag(0, 3);
  expect(readSelectionOffsets(e.overlay)).toEqual({ start: 0, end: 2 });
  expect(e.send('insertText', { data: 'b' })).toBe(false);
  expect(e.own()).toBe('b');
});

it('types at the end of the text when only the caret holder is selected', () => {
  const e = open('a');
  e.select(1);
  e.native('insertLineBreak', 'a\n\n');
  e.drag(2, 3);
  expect(readSelectionOffsets(e.overlay)).toEqual({ start: 2, end: 2 });
  expect(e.send('insertText', { data: 'b' })).toBe(false);
  expect(e.own()).toBe('a\nb');
});
