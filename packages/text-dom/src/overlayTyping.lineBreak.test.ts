import { beforeEach, expect, it, vi } from 'vitest';
import type { RunStylePatch } from '@weasel-js/text';
import { DEFAULT_TEXT_STYLE } from '@weasel-js/text';
import { domToRuns, runsToDom } from './domRuns';
import { typingHandlers, type TypingHost } from './overlayTyping';

function mount(pending: RunStylePatch = {}, armedAt = -1) {
  const overlay = document.createElement('div');
  overlay.setAttribute('contenteditable', 'true');
  document.body.appendChild(overlay);
  const host: TypingHost = {
    pending: (at) => (at === armedAt ? pending : {}),
    base: () => DEFAULT_TEXT_STYLE,
    lastRange: () => null,
    onWritten: vi.fn(),
    onEdited: vi.fn(),
    history: { before: vi.fn(), after: vi.fn(), seal: vi.fn(), moved: vi.fn(), undo: vi.fn(), redo: vi.fn() },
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
