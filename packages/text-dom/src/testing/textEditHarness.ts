import { charOffsetToDomPosition } from '../domOffsets';
import { docOf, isText, selectionIn } from '../ownDocument';
import { act } from '@testing-library/react';
import type { UseTextEditOptions } from '../textEditTypes';
import type { StyledRun } from '@weasel-js/text';
import { resolveScreenLength } from '@weasel-js/paint';
import type { TextStyle } from '@weasel-js/text';

export function makeHarness(initial: Record<string, string>) {
  // No prototype, so an id such as `__proto__` or `constructor` is an entry like any other.
  const texts: Record<string, string> = Object.assign(Object.create(null), initial);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const commits: Array<{ id: string; text: string }> = [];
  const options: { opts: UseTextEditOptions } = {
    opts: {
      container,
      getText: (id) => (Object.hasOwn(texts, id) ? texts[id] : ''),
      getStyle: () => ({ fontSize: 16 }),
      getScreenPose: (id) => (Object.hasOwn(texts, id) ? { x: 0, y: 0, width: 200, height: 40, fontSize: 16 } : null),
      setText: (id, text) => {
        texts[id] = text;
        commits.push({ id, text });
      },
    },
  };
  return { ...options, container, commits, texts };
}

export function getOverlay(container: HTMLElement): HTMLDivElement | null {
  return container.querySelector('div[contenteditable="true"]');
}

/** A keystroke at the end of the text, so the commit has something to write. */
export function appendChar(overlay: HTMLElement, ch: string): void {
  const end = charOffsetToDomPosition(overlay, Infinity)!;
  const range = docOf(overlay).createRange();
  range.setStart(end.node, end.offset);
  range.collapse(true);
  insertText(range, ch);
}

export function makeRichHarness(initial: Record<string, { text: string; runs?: StyledRun[] }>) {
  // No prototype, so an id such as `__proto__` or `constructor` is an entry like any other.
  const data: Record<string, { text: string; runs?: StyledRun[] }> = Object.assign(Object.create(null), initial);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const textCommits: Array<{ id: string; text: string }> = [];
  const runCommits: Array<{ id: string; runs: StyledRun[] }> = [];
  const options: { opts: UseTextEditOptions } = {
    opts: {
      container,
      getText: (id) => data[id]?.text ?? '',
      getStyle: () => ({ fontSize: 16 }),
      getScreenPose: (id) => (Object.hasOwn(data, id) ? { x: 0, y: 0, width: 200, height: 40, fontSize: 16 } : null),
      setText: (id, text) => { data[id] = { ...data[id], text }; textCommits.push({ id, text }); },
      getRuns: (id) => data[id]?.runs,
      setRuns: (id, runs) => { data[id] = { ...data[id], runs }; runCommits.push({ id, runs }); },
    },
  };
  return { ...options, container, data, textCommits, runCommits };
}

export function selectChars(overlay: HTMLElement, start: number, end: number): void {
  const range = docOf(overlay).createRange();
  const a = charOffsetToDomPosition(overlay, start)!;
  const b = charOffsetToDomPosition(overlay, end)!;
  range.setStart(a.node, a.offset);
  range.setEnd(b.node, b.offset);
  const sel = selectionIn(overlay);
  sel?.removeAllRanges();
  sel?.addRange(range);
}

export function pressKey(
  overlay: HTMLElement,
  key: string,
  mods: { meta?: boolean; ctrl?: boolean; shift?: boolean } = {},
): KeyboardEvent {
  const ev = new KeyboardEvent('keydown', {
    key,
    metaKey: mods.meta ?? false,
    ctrlKey: mods.ctrl ?? false,
    shiftKey: mods.shift ?? false,
    bubbles: true,
    cancelable: true,
  });
  overlay.dispatchEvent(ev);
  return ev;
}

export function placeCaretAtChar(overlay: HTMLElement, charOffset: number): void {
  const at = charOffsetToDomPosition(overlay, charOffset);
  if (at) selectionIn(overlay)?.collapse(at.node, at.offset);
}

// jsdom implements no contenteditable editing, so it never fires `beforeinput`
// on its own, and does nothing for one the hook leaves to the browser. This
// stands in for that default: the text replaces the selection, in the caret's text node, and an
// `input` follows. `overlayTyping.browser.test.tsx` types with real keys.
export function dispatchBeforeInput(overlay: HTMLElement, data: string): void {
  const ev = new InputEvent('beforeinput', {
    inputType: 'insertText',
    data,
    bubbles: true,
    cancelable: true,
  });
  if (!overlay.dispatchEvent(ev)) return;
  const selection = selectionIn(overlay);
  const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
  if (!selection || !range || !overlay.contains(range.commonAncestorContainer)) {
    throw new Error('typing requires a selection inside the overlay');
  }
  range.deleteContents();
  const end = insertText(range, data);
  selection.collapse(end.node, end.offset);
  overlay.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data, bubbles: true }));
}

function insertText(range: Range, data: string): { node: Text; offset: number } {
  const { startContainer, startOffset } = range;
  if (isText(startContainer)) {
    startContainer.insertData(startOffset, data);
    return { node: startContainer, offset: startOffset + data.length };
  }
  const text = docOf(startContainer).createTextNode(data);
  range.insertNode(text);
  return { node: text, offset: data.length };
}

/** Rich harness with a caller-supplied node style and screen font size, so
 *  the world→screen factor (`pose.fontSize / style.fontSize`) is testable. */
export function makeTrackingHarness(
  runs: StyledRun[],
  style: TextStyle,
  screenFontSize = resolveScreenLength(style.fontSize ?? 16, 1),
) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const runCommits: Array<{ id: string; runs: StyledRun[] }> = [];
  const options: { opts: UseTextEditOptions } = {
    opts: {
      container,
      getText: () => runs.map((r) => r.text).join(''),
      getStyle: () => style,
      getScreenPose: () => ({ x: 0, y: 0, width: 200, height: 40, fontSize: screenFontSize }),
      setText: () => {},
      getRuns: () => runs,
      setRuns: (id, next) => { runCommits.push({ id, runs: next }); },
    },
  };
  return { ...options, container, runCommits };
}

/**
 * `selectionchange` is fired from a task, not synchronously — jsdom copies the
 * browser here — so a test that moves the caret has to let a macrotask run
 * before the hook has observed it. Anything the hook itself writes (its own
 * style application, edit start) syncs synchronously and needs no flush.
 */
export async function selectCharsAndSettle(overlay: HTMLElement, start: number, end: number): Promise<void> {
  await act(async () => {
    selectChars(overlay, start, end);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

export async function placeCaretAndSettle(overlay: HTMLElement, charOffset: number): Promise<void> {
  await act(async () => {
    placeCaretAtChar(overlay, charOffset);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** Replace a plain-text overlay's contents with `text`, standing in for an edit. */
export function seedPlainOverlay(overlay: HTMLElement, text: string): void {
  overlay.replaceChildren(docOf(overlay).createTextNode(text));
}
