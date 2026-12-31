import { beforeEach, expect, it, vi } from 'vitest';
import type { RunStylePatch } from '@weasel-js/text';
import { DEFAULT_TEXT_STYLE } from '@weasel-js/text';
import { domToRuns, runsToDom } from '../domText/domRuns';
import { typingHandlers, type TypingHost } from './overlayTyping';

function mount(pending: RunStylePatch = {}, armedAt = -1) {
  const overlay = document.createElement('div');
  overlay.setAttribute('contenteditable', 'true');
  document.body.appendChild(overlay);
  const host: TypingHost = {
    pending: (at) => (at === armedAt ? pending : {}),
    base: () => DEFAULT_TEXT_STYLE,
    holder: { trim: (runs) => runs, expect: vi.fn(), edited: vi.fn() },
    lastRange: () => null,
    onWritten: vi.fn(),
    onEdited: vi.fn(),
    history: { before: vi.fn(), after: vi.fn(), seal: vi.fn(), startCompose: vi.fn(), endCompose: vi.fn(), moved: vi.fn(), undo: vi.fn(), redo: vi.fn() },
  };
  return { overlay, host, ...typingHandlers(overlay, host) };
}

const lineBreak = (): InputEvent => new InputEvent('beforeinput', { inputType: 'insertLineBreak', cancelable: true });

beforeEach(() => { document.body.innerHTML = ''; });

it('gives a line break typed in plain text the style armed at the caret', () => {
  const { overlay, onBeforeInput } = mount({ bold: true }, 1);
  runsToDom([{ text: 'ab' }], overlay);
  window.getSelection()!.collapse(overlay.firstChild!.firstChild!, 1);
  const ev = lineBreak();
  onBeforeInput(ev);
  expect(ev.defaultPrevented).toBe(true);
  expect(domToRuns(overlay)).toEqual([{ text: 'a' }, { text: '\n', bold: true }, { text: 'b' }]);
});

it('leaves a line break typed in plain text with nothing armed to the browser', () => {
  const { overlay, onBeforeInput } = mount();
  runsToDom([{ text: 'ab' }], overlay);
  window.getSelection()!.collapse(overlay.firstChild!.firstChild!, 1);
  const ev = lineBreak();
  onBeforeInput(ev);
  expect(ev.defaultPrevented).toBe(false);
});

it('writes a line break over a selected break stand-in as a line feed, through the runs', () => {
  const { overlay, onBeforeInput } = mount();
  runsToDom([{ text: 'a b' }], overlay);
  const standIn = overlay.querySelector('[data-break]')!.firstChild!;
  window.getSelection()!.setBaseAndExtent(standIn, 0, standIn, 1);
  const ev = lineBreak();
  onBeforeInput(ev);
  expect(ev.defaultPrevented).toBe(true);
  expect(domToRuns(overlay)).toEqual([{ text: 'a\nb' }]);
});

it('writes a line break over a selection that takes in a break stand-in through the runs', () => {
  const { overlay, onBeforeInput } = mount();
  runsToDom([{ text: 'ab cd' }], overlay);
  const text = overlay.querySelector('[data-run]')!;
  const [first, , last] = Array.from(text.childNodes);
  window.getSelection()!.setBaseAndExtent(first, 1, last, 1);
  const ev = lineBreak();
  onBeforeInput(ev);
  expect(ev.defaultPrevented).toBe(true);
  expect(domToRuns(overlay)).toEqual([{ text: 'a\nd' }]);
});

it('gives a line break typed over a selection the style of its first character', () => {
  const { overlay, onBeforeInput } = mount();
  runsToDom([{ text: 'ab', bold: true }, { text: 'cd' }], overlay);
  window.getSelection()!.setBaseAndExtent(overlay.children[0].firstChild!, 1, overlay.children[1].firstChild!, 1);
  const ev = lineBreak();
  onBeforeInput(ev);
  expect(ev.defaultPrevented).toBe(true);
  expect(domToRuns(overlay)).toEqual([{ text: 'a\n', bold: true }, { text: 'd' }]);
});

it('gives a line break typed between two runs the run before it, as a typed character gets', () => {
  const { overlay, onBeforeInput } = mount();
  runsToDom([{ text: 'a', bold: true }, { text: 'b' }], overlay);
  window.getSelection()!.collapse(overlay.children[1].firstChild!, 0);
  onBeforeInput(lineBreak());
  expect(domToRuns(overlay)).toEqual([{ text: 'a\n', bold: true }, { text: 'b' }]);
});
