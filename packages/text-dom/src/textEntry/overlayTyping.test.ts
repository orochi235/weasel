import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RunStylePatch } from '@weasel-js/text';
import { DEFAULT_TEXT_STYLE } from '@weasel-js/text';
import { domToRuns, runsToDom } from '../domText/domRuns';
import { typingHandlers, type TypingHost } from './overlayTyping';

/** Typing handlers over a fresh overlay, with `pending` armed at the caret `armedAt`. */
function mount(pending: RunStylePatch = {}, armedAt = 2) {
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

function insertText(data: string, targetRange?: StaticRange): InputEvent {
  const ev = new InputEvent('beforeinput', { inputType: 'insertText', data, cancelable: true });
  if (targetRange) ev.getTargetRanges = () => [targetRange];
  return ev;
}

function caretAt(node: Node, offset: number): void {
  window.getSelection()!.collapse(node, offset);
}

describe('typingHandlers', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('writes a line break typed at the start of a break stand-in before it, through the runs', () => {
    const { overlay, onBeforeInput } = mount();
    runsToDom([{ text: 'a\u2028b' }], overlay);
    caretAt(overlay.querySelector('[data-break]')!.firstChild!, 0);
    const ev = new InputEvent('beforeinput', { inputType: 'insertLineBreak', cancelable: true });
    onBeforeInput(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(domToRuns(overlay)).toEqual([{ text: 'a\n\u2028b' }]);
  });

  it('leaves a character typed inside a text node to the browser', () => {
    const { overlay, host, onBeforeInput } = mount();
    runsToDom([{ text: 'ab', bold: true }], overlay);
    caretAt(overlay.firstChild!.firstChild!, 1);
    const ev = insertText('X');
    onBeforeInput(ev);
    expect(ev.defaultPrevented).toBe(false);
    expect(host.onEdited).not.toHaveBeenCalled();
  });

  it('gives a character typed between two run spans the run before it, as the caret reports, and the caret after it', () => {
    const { overlay, host, onBeforeInput } = mount();
    runsToDom([{ text: 'a', bold: true }, { text: 'b' }], overlay);
    caretAt(overlay, 1);
    const ev = insertText('X');
    onBeforeInput(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(domToRuns(overlay)).toEqual([{ text: 'aX', bold: true }, { text: 'b' }]);
    const sel = window.getSelection()!;
    expect(sel.anchorNode!.nodeType).toBe(Node.TEXT_NODE);
    expect(sel.anchorNode!.parentElement!.closest('[data-run]')).toBe(overlay.children[0]);
    expect(host.onWritten).toHaveBeenCalledWith({ start: 2, end: 2 });
    expect(host.onEdited).toHaveBeenCalledTimes(1);
  });

  it('gives a character typed at the start of a later run\'s text the run before it, as the caret reports', () => {
    const { overlay, host, onBeforeInput } = mount();
    runsToDom([{ text: 'ab', bold: true }, { text: 'cd' }], overlay);
    caretAt(overlay.children[1]!.firstChild!, 0);
    const ev = insertText('X');
    onBeforeInput(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(domToRuns(overlay)).toEqual([{ text: 'abX', bold: true }, { text: 'cd' }]);
    expect(host.onWritten).toHaveBeenCalledWith({ start: 3, end: 3 });
  });

  it('gives a character typed before the first run span that run', () => {
    const { overlay, onBeforeInput } = mount();
    runsToDom([{ text: 'a', italic: true }, { text: 'b' }], overlay);
    caretAt(overlay, 0);
    onBeforeInput(insertText('X'));
    expect(domToRuns(overlay)).toEqual([{ text: 'Xa', italic: true }, { text: 'b' }]);
  });

  it('gives a character typed over a selection the style of its first character, as a paste over it takes', () => {
    for (const inputType of ['insertText', 'insertFromPaste']) {
      const { overlay, onBeforeInput } = mount();
      runsToDom([{ text: 'ab' }, { text: 'cd', bold: true }], overlay);
      const range = document.createRange();
      range.setStart(overlay.firstChild!.firstChild!, 2);
      range.setEnd(overlay.lastChild!.firstChild!, 2);
      window.getSelection()!.removeAllRanges();
      window.getSelection()!.addRange(range);
      const ev = inputType === 'insertText' ? insertText('x') : paste(inputType, { 'text/plain': 'x' });
      onBeforeInput(ev);
      expect(ev.defaultPrevented).toBe(true);
      expect(domToRuns(overlay)).toEqual([{ text: 'ab' }, { text: 'x', bold: true }]);
      overlay.remove();
    }
  });

  it('writes an armed style into a run of its own', () => {
    const { overlay, host, onBeforeInput } = mount({ bold: true });
    runsToDom([{ text: 'ab' }], overlay);
    caretAt(overlay.firstChild!.firstChild!, 2);
    const ev = insertText('X');
    onBeforeInput(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(domToRuns(overlay)).toEqual([{ text: 'ab' }, { text: 'X', bold: true }]);
    expect(host.onWritten).toHaveBeenCalledWith({ start: 3, end: 3 });
    expect(host.onEdited).toHaveBeenCalledTimes(1);
  });

  it('types plainly at a caret other than the one a style was armed at', () => {
    const { overlay, onBeforeInput } = mount({ bold: true }, 2);
    runsToDom([{ text: 'ab' }], overlay);
    caretAt(overlay.firstChild!.firstChild!, 0);
    const ev = insertText('X');
    onBeforeInput(ev);
    expect(ev.defaultPrevented).toBe(false);
    expect(domToRuns(overlay)).toEqual([{ text: 'ab' }]);
  });

  it('pastes plainly at a caret other than the one a style was armed at', () => {
    const { overlay, onBeforeInput } = mount({ bold: true }, 2);
    runsToDom([{ text: 'ab' }], overlay);
    caretAt(overlay.firstChild!.firstChild!, 0);
    onBeforeInput(paste('insertFromPaste', { 'text/plain': 'X' }));
    expect(domToRuns(overlay)).toEqual([{ text: 'Xab' }]);
  });

  it('keeps the styling of the run an armed style types into', () => {
    const { overlay, onBeforeInput } = mount({ bold: true });
    runsToDom([{ text: 'ab', italic: true, fontSize: 30 }], overlay);
    caretAt(overlay.firstChild!.firstChild!, 2);
    onBeforeInput(insertText('X'));
    expect(domToRuns(overlay)).toEqual([
      { text: 'ab', italic: true, fontSize: 30 },
      { text: 'X', italic: true, fontSize: 30, bold: true },
    ]);
  });

  it('takes off a flag an armed false names, keeping the rest of the run', () => {
    const { overlay, onBeforeInput } = mount({ underline: false });
    runsToDom([{ text: 'ab', italic: true, underline: true }], overlay);
    caretAt(overlay.firstChild!.firstChild!, 2);
    onBeforeInput(insertText('X'));
    expect(domToRuns(overlay)).toEqual([
      { text: 'ab', italic: true, underline: true },
      { text: 'X', italic: true },
    ]);
  });

  // The double-space period and a text replacement arrive as `insertText`
  // over a range that is not the caret.
  it('leaves input that names its own range to the browser, an armed style or not', () => {
    for (const pending of [{}, { bold: true }]) {
      const { overlay, onBeforeInput } = mount(pending);
      runsToDom([{ text: 'ab ' }], overlay);
      // The space the text ends in hangs, in a piece of its own.
      const text = overlay.firstChild!.firstChild!;
      const space = overlay.querySelector('[data-hang]')!.firstChild!;
      caretAt(space, 1);
      const ev = insertText('. ', new StaticRange({ startContainer: text, startOffset: 2, endContainer: space, endOffset: 1 }));
      onBeforeInput(ev);
      expect(ev.defaultPrevented).toBe(false);
      overlay.remove();
    }
  });

  it('reports an edit the browser made', () => {
    const { overlay, host, onInput } = mount();
    onInput(new InputEvent('input', { inputType: 'insertText', data: 'x' }));
    expect(host.onEdited).toHaveBeenCalledTimes(1);
    overlay.remove();
  });
});

/** A composition the browser types into the text node holding the caret, as an IME does. */
function compose(
  handlers: ReturnType<typeof mount>, node: Text, offset: number, data: string,
): void {
  caretAt(node, offset);
  handlers.onCompositionStart();
  node.insertData(offset, data);
  caretAt(node, offset + data.length);
  handlers.onInput(new InputEvent('input', { inputType: 'insertCompositionText', data, isComposing: true }));
  handlers.onCompositionEnd();
}

describe('typingHandlers: a composition', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('gives an armed style to the text an input method commits', () => {
    const h = mount({ bold: true });
    runsToDom([{ text: 'ab', italic: true }], h.overlay);
    compose(h, h.overlay.firstChild!.firstChild as Text, 2, 'かな');
    expect(domToRuns(h.overlay)).toEqual([
      { text: 'ab', italic: true },
      { text: 'かな', italic: true, bold: true },
    ]);
    expect(h.host.onWritten).toHaveBeenCalledWith({ start: 4, end: 4 });
  });

  it('leaves a composition with nothing armed as the browser typed it', () => {
    const h = mount();
    runsToDom([{ text: 'ab', italic: true }], h.overlay);
    compose(h, h.overlay.firstChild!.firstChild as Text, 1, 'か');
    expect(domToRuns(h.overlay)).toEqual([{ text: 'aかb', italic: true }]);
    expect(h.host.onWritten).not.toHaveBeenCalled();
  });

  it('gives a composition at the start of a later run the run before it, as typing there gets', () => {
    const h = mount();
    runsToDom([{ text: 'a' }, { text: 'b', bold: true }], h.overlay);
    compose(h, h.overlay.children[1]!.firstChild as Text, 0, 'か');
    expect(domToRuns(h.overlay)).toEqual([{ text: 'aか' }, { text: 'b', bold: true }]);
    expect(h.host.onWritten).toHaveBeenCalledWith({ start: 2, end: 2 });
  });

  it('gives a composition over a selection the style of the first character it replaces', () => {
    const h = mount();
    runsToDom([{ text: 'ab' }, { text: 'cd', bold: true }], h.overlay);
    const [first, last] = Array.from(h.overlay.children, (el) => el.firstChild as Text);
    window.getSelection()!.setBaseAndExtent(first, 2, last, 2);
    h.onCompositionStart();
    // The browser deletes the selection and types at the end of the run before it.
    last.data = '';
    first.insertData(2, 'か');
    caretAt(first, 3);
    h.onInput(new InputEvent('input', { inputType: 'insertCompositionText', data: 'か', isComposing: true }));
    h.onCompositionEnd();
    expect(domToRuns(h.overlay)).toEqual([{ text: 'ab' }, { text: 'か', bold: true }]);
  });

  it('puts small-caps letters in their pieces once the composition ends', () => {
    const h = mount();
    runsToDom([{ text: 'A', fontVariantCaps: 'small-caps' }], h.overlay);
    const text = h.overlay.firstChild!.firstChild as Text;
    compose(h, text, 1, 'b');
    expect(h.overlay.querySelector('[data-small-caps]')?.textContent).toBe('b');
  });
});

function paste(inputType: string, data: Record<string, string> | null, targetRange?: StaticRange): InputEvent {
  const ev = new InputEvent('beforeinput', { inputType, cancelable: true });
  Object.defineProperty(ev, 'dataTransfer', {
    value: data && { getData: (type: string) => data[type] ?? '' },
  });
  if (targetRange) ev.getTargetRanges = () => [targetRange];
  return ev;
}

describe('typingHandlers: a paste or a drop', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('writes pasted markup as runs styled like the run they join, emphasis added', () => {
    const { overlay, host, onBeforeInput } = mount();
    runsToDom([{ text: 'ab', fontSize: 30, fontWeight: 300 }, { text: 'cd' }], overlay);
    caretAt(overlay.firstChild!.firstChild!, 1);
    const ev = paste('insertFromPaste', { 'text/html': '<p style="font-size: 9px">x <b>y</b></p><p>z</p>' });
    onBeforeInput(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(domToRuns(overlay)).toEqual([
      { text: 'ax ', fontSize: 30, fontWeight: 300 },
      { text: 'y', fontSize: 30, bold: true },
      { text: '\nzb', fontSize: 30, fontWeight: 300 },
      { text: 'cd' },
    ]);
    expect(overlay.querySelector('p, b')).toBeNull();
    expect(host.onWritten).toHaveBeenCalledWith({ start: 6, end: 6 });
    expect(host.onEdited).toHaveBeenCalledTimes(1);
    expect(window.getSelection()!.getRangeAt(0).collapsed).toBe(true);
  });

  it('replaces the selection, in the style of its first character', () => {
    const { overlay, onBeforeInput } = mount();
    runsToDom([{ text: 'ab' }, { text: 'cd', italic: true }], overlay);
    const sel = window.getSelection()!;
    sel.setBaseAndExtent(overlay.children[1].firstChild!, 0, overlay.children[1].firstChild!, 2);
    onBeforeInput(paste('insertFromPaste', { 'text/plain': 'X\r\nY' }));
    expect(domToRuns(overlay)).toEqual([{ text: 'ab' }, { text: 'X\nY', italic: true }]);
  });

  it('drops at the range the event names, not at the selection', () => {
    const { overlay, onBeforeInput } = mount();
    runsToDom([{ text: 'abcd' }], overlay);
    const text = overlay.firstChild!.firstChild!;
    caretAt(text, 0);
    const at = new StaticRange({ startContainer: text, startOffset: 3, endContainer: text, endOffset: 3 });
    onBeforeInput(paste('insertFromDrop', { 'text/plain': 'X' }, at));
    expect(domToRuns(overlay)).toEqual([{ text: 'abcXd' }]);
  });

  it('gives an armed style to what is pasted', () => {
    const { overlay, onBeforeInput } = mount({ underline: true });
    runsToDom([{ text: 'ab' }], overlay);
    caretAt(overlay.firstChild!.firstChild!, 2);
    onBeforeInput(paste('insertFromPaste', { 'text/plain': 'X' }));
    expect(domToRuns(overlay)).toEqual([{ text: 'ab' }, { text: 'X', underline: true }]);
  });

  it('inserts nothing for a clipboard with no text, and leaves an event with no data, nor a paste before it, to the browser', () => {
    const { overlay, host, onBeforeInput } = mount();
    runsToDom([{ text: 'ab' }], overlay);
    caretAt(overlay.firstChild!.firstChild!, 1);
    const image = paste('insertFromPaste', { 'text/html': '<img src="x.png">' });
    onBeforeInput(image);
    expect(image.defaultPrevented).toBe(true);
    expect(domToRuns(overlay)).toEqual([{ text: 'ab' }]);
    expect(host.onEdited).not.toHaveBeenCalled();
    const bare = paste('insertFromPaste', null);
    onBeforeInput(bare);
    expect(bare.defaultPrevented).toBe(false);
  });
});

describe('typingHandlers: a paste or a drop whose input carries no data', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  /** A transfer holding `data` while its event is under way, and nothing after, as a browser's does. */
  function blanking(data: Record<string, string>) {
    let live = true;
    return { transfer: { getData: (type: string) => (live ? data[type] ?? '' : '') }, end: () => { live = false; } };
  }

  it('writes what the paste event carried through the runs, emphasis kept and layout dropped', () => {
    const { overlay, onBeforeInput, onPaste } = mount();
    runsToDom([{ text: 'ab' }], overlay);
    caretAt(overlay.firstChild!.firstChild!, 2);
    const clip = blanking({ 'text/html': '<p style="font-size: 9px">x <b>y</b></p>', 'text/plain': 'x y' });
    const ev = new Event('paste') as ClipboardEvent;
    Object.defineProperty(ev, 'clipboardData', { value: clip.transfer });
    onPaste(ev);
    clip.end();
    const input = paste('insertFromPaste', null);
    onBeforeInput(input);
    expect(input.defaultPrevented).toBe(true);
    expect(domToRuns(overlay)).toEqual([{ text: 'abx ' }, { text: 'y', bold: true }]);
  });

  it('keeps a drop event\'s transfer through the deletion a move makes before its insertion', () => {
    const { overlay, onBeforeInput, onDrop } = mount();
    runsToDom([{ text: 'ab' }], overlay);
    const drop = new Event('drop') as DragEvent;
    Object.defineProperty(drop, 'dataTransfer', { value: blanking({ 'text/plain': 'Z' }).transfer });
    onDrop(drop);
    caretAt(overlay.firstChild!.firstChild!, 0);
    onBeforeInput(new InputEvent('beforeinput', { inputType: 'deleteByDrag', cancelable: true }));
    caretAt(overlay.firstChild!.firstChild!, 2);
    onBeforeInput(paste('insertFromDrop', null));
    expect(domToRuns(overlay)).toEqual([{ text: 'abZ' }]);
  });

  it('takes a script\'s plain beforeinput, which names no input type, with no paste or drop before it', () => {
    const { overlay, onBeforeInput } = mount();
    runsToDom([{ text: 'ab' }], overlay);
    caretAt(overlay.firstChild!.firstChild!, 2);
    expect(() => onBeforeInput(new Event('beforeinput') as InputEvent)).not.toThrow();
    expect(domToRuns(overlay)).toEqual([{ text: 'ab' }]);
  });

  it('spends a paste event\'s transfer on the one paste it made', () => {
    const { overlay, onBeforeInput, onPaste } = mount();
    runsToDom([{ text: 'ab' }], overlay);
    caretAt(overlay.firstChild!.firstChild!, 2);
    const ev = new Event('paste') as ClipboardEvent;
    Object.defineProperty(ev, 'clipboardData', { value: { getData: (t: string) => (t === 'text/plain' ? 'X' : '') } });
    onPaste(ev);
    onBeforeInput(paste('insertFromPaste', null));
    const again = paste('insertFromPaste', null);
    onBeforeInput(again);
    expect(again.defaultPrevented).toBe(false);
    expect(domToRuns(overlay)).toEqual([{ text: 'abX' }]);
  });
});

describe('typingHandlers: input that cannot be canceled', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  /** Send `ev`, then what the browser does with it: `typed` put into the second run's text, and its `input`. */
  function landInSecondRun(h: ReturnType<typeof mount>, ev: InputEvent, typed: string): void {
    const text = h.overlay.children[1].firstChild as Text;
    caretAt(text, 0);
    const before = h.overlay.innerHTML;
    h.onBeforeInput(ev);
    expect(h.overlay.innerHTML).toBe(before);
    text.insertData(0, typed);
    caretAt(text, typed.length);
    h.onInput(new InputEvent('input', { inputType: ev.inputType, data: ev.data }));
  }

  it.each([
    ['insertText', 'x', 'x'],
    ['insertLineBreak', null, '\n'],
  ])('lets the browser make an %s, then styles it as typing there is', (inputType, data, typed) => {
    const h = mount({ italic: true }, 1);
    runsToDom([{ text: 'a', bold: true }, { text: 'b' }], h.overlay);
    landInSecondRun(h, new InputEvent('beforeinput', { inputType, data }), typed);
    expect(domToRuns(h.overlay)).toEqual([{ text: 'a', bold: true }, { text: typed, bold: true, italic: true }, { text: 'b' }]);
    expect(h.host.onEdited).toHaveBeenCalledTimes(1);
  });

  it('puts a paste the browser made through the runs, in place of its own markup', () => {
    const h = mount();
    runsToDom([{ text: 'a', bold: true }, { text: 'b' }], h.overlay);
    const ev = paste('insertFromPaste', { 'text/html': 'x<i>y</i>' });
    Object.defineProperty(ev, 'cancelable', { value: false });
    Object.defineProperty(ev, 'defaultPrevented', { value: false });
    landInSecondRun(h, ev, 'xy');
    expect(domToRuns(h.overlay)).toEqual([
      { text: 'ax', bold: true }, { text: 'y', bold: true, italic: true }, { text: 'b' },
    ]);
  });
});

describe('typingHandlers: the end of a composition', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('settles the history before the edit hears of the change, for one that commits and one that is canceled', () => {
    for (const shown of ['abか', 'ab']) {
      const { overlay, host, onCompositionStart, onCompositionEnd } = mount();
      runsToDom([{ text: 'ab' }], overlay);
      caretAt(overlay.firstChild!.firstChild!, 2);
      const order: string[] = [];
      vi.mocked(host.history.endCompose).mockImplementation(() => { order.push('endCompose'); });
      vi.mocked(host.onEdited).mockImplementation(() => { order.push('onEdited'); });
      onCompositionStart();
      runsToDom([{ text: shown }], overlay);
      caretAt(overlay.firstChild!.firstChild!, shown.length);
      onCompositionEnd();
      expect(order).toEqual(['endCompose', 'onEdited']);
    }
  });
});
