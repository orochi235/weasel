import { expect, it, vi } from 'vitest';
import { DEFAULT_TEXT_STYLE } from '@weasel-js/text';
import { restoreOverlayFocus, writeRunsPreservingSelection } from './overlaySelection';

it('returns focus to the overlay without scrolling it or the page', () => {
  const overlay = document.createElement('div');
  overlay.setAttribute('contenteditable', 'true');
  overlay.textContent = 'abc';
  const chrome = document.createElement('button');
  document.body.append(overlay, chrome);
  chrome.focus();
  // A proxy: jsdom scrolls nothing on focus, so what can be checked is the option passed.
  const focus = vi.spyOn(overlay, 'focus');
  restoreOverlayFocus(overlay, { start: 1, end: 2 });
  expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  overlay.remove();
  chrome.remove();
});

it("focuses through the overlay's own focus path when given one", () => {
  const overlay = document.createElement('div');
  overlay.setAttribute('contenteditable', 'true');
  overlay.textContent = 'abc';
  const chrome = document.createElement('button');
  document.body.append(overlay, chrome);
  chrome.focus();
  const bare = vi.spyOn(overlay, 'focus');
  const focus = vi.fn(() => HTMLElement.prototype.focus.call(overlay));
  restoreOverlayFocus(overlay, { start: 1, end: 2 }, focus);
  expect(focus).toHaveBeenCalledOnce();
  expect(bare).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(overlay);
  overlay.remove();
  chrome.remove();
});

for (const [what, markup] of [
  ['a <dialog> with no role', '<dialog open><button>step</button></dialog>'],
  ['an alertdialog', '<div role="alertdialog"><button>step</button></div>'],
] as const) {
  it(`leaves focus on a control inside ${what}`, () => {
    const overlay = document.createElement('div');
    overlay.setAttribute('contenteditable', 'true');
    overlay.textContent = 'abc';
    const host = document.createElement('div');
    host.innerHTML = markup;
    document.body.append(overlay, host);
    const control = host.querySelector('button')!;
    control.focus();
    restoreOverlayFocus(overlay, { start: 1, end: 2 });
    expect(document.activeElement).toBe(control);
    overlay.remove();
    host.remove();
  });
}

it('keeps focus on a dialog control when restoring the selection focuses the overlay', () => {
  const overlay = document.createElement('div');
  overlay.setAttribute('contenteditable', 'true');
  overlay.tabIndex = 0;
  const host = document.createElement('div');
  host.innerHTML = '<div role="dialog"><button>red</button></div>';
  document.body.append(overlay, host);
  const control = host.querySelector('button')!;
  control.focus();
  // Chromium's habit, which jsdom does not have: adding a range in an editable element focuses it.
  const addRange = vi.spyOn(Selection.prototype, 'addRange').mockImplementation(function (this: Selection, r: Range) {
    overlay.focus();
    addRange.mockRestore();
    this.addRange(r);
  });
  writeRunsPreservingSelection(overlay, [{ text: 'abc', bold: true }], { start: 0, end: 3 }, DEFAULT_TEXT_STYLE);
  expect(document.activeElement).toBe(control);
  overlay.remove();
  host.remove();
});
