/** An overlay, or the chrome styling its text, inside a shadow root: focus and presses are told apart in there. */
import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { DEFAULT_TEXT_STYLE } from '@weasel-js/text';
import { runsToDom } from './domRuns';
import { restoreOverlayFocus, writeRunsPreservingSelection } from './overlaySelection';
import { getOverlay, makeHarness } from '../testing/textEditHarness';
import { useTextEdit } from '../useTextEdit';

beforeEach(() => { document.body.innerHTML = ''; });

function shadowIn(parent: Node, mode: ShadowRootMode = 'open'): ShadowRoot {
  const host = document.createElement('div');
  parent.appendChild(host);
  return host.attachShadow({ mode });
}

function overlayIn(parent: Node): HTMLElement {
  const overlay = document.createElement('div');
  overlay.setAttribute('contenteditable', 'true');
  overlay.tabIndex = 0;
  parent.appendChild(overlay);
  runsToDom([{ text: 'abc' }], overlay);
  return overlay;
}

for (const [where, dialogRoot] of [
  ['a dialog inside a shadow root', () => shadowIn(document.body)],
  ['a dialog around a shadow root', () => document.body],
] as const) {
  it(`leaves focus on a button of ${where} as it styles the text`, () => {
    const overlay = overlayIn(document.body);
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialogRoot().appendChild(dialog);
    const button = document.createElement('button');
    (where.includes('around') ? shadowIn(dialog) : dialog).appendChild(button);
    button.focus();
    const range = { start: 0, end: 2 };
    writeRunsPreservingSelection(overlay, [{ text: 'abc' }], range, DEFAULT_TEXT_STYLE);
    restoreOverlayFocus(overlay, range);
    expect((button.getRootNode() as Document | ShadowRoot).activeElement).toBe(button);
  });
}

it('leaves the focus of an overlay in a shadow root where it is', () => {
  const root = shadowIn(document.body);
  const overlay = overlayIn(root);
  overlay.focus();
  let focused = 0;
  restoreOverlayFocus(overlay, { start: 0, end: 0 }, () => { focused++; });
  expect(focused).toBe(0);
});

function editInShadow(mode: ShadowRootMode = 'open', around: Node = document.body) {
  const h = makeHarness({ a: 'abc' });
  const root = shadowIn(around, mode);
  const container = document.createElement('div');
  root.appendChild(container);
  const toolbar = document.createElement('button');
  root.appendChild(toolbar);
  const hook = renderHook(() => useTextEdit({
    ...h.opts, container, isEditorChrome: (el) => el === toolbar,
    getStyle: () => ({ fontSize: 16, selectionColor: 'red' }),
  }));
  act(() => hook.result.current.startEdit('a'));
  const press = (el: Element) => act(() => {
    el.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
  });
  return { root, toolbar, hook, press, overlay: getOverlay(container)! };
}

it('keeps an edit in a shadow root open through a press in its overlay or its chrome, and ends it on one elsewhere', () => {
  const { hook, press, overlay, toolbar } = editInShadow();
  press(overlay);
  press(toolbar);
  expect(hook.result.current.editingId).toBe('a');
  press(document.body);
  expect(hook.result.current.editingId).toBeNull();
});

it('colors the selection of an overlay in a shadow root from inside it', () => {
  const { root, hook } = editInShadow();
  expect(root.querySelector('style')?.textContent).toContain('::selection');
  act(() => hook.result.current.cancelEdit());
  expect(root.querySelector('style')).toBeNull();
});

for (const mode of ['open', 'closed'] as const) {
  it(`keeps an edit in a ${mode} shadow root open through presses on its text and its chrome, nested or not`, () => {
    for (const around of [document.body, shadowIn(document.body, mode)]) {
      const { hook, press, overlay, toolbar } = editInShadow(mode, around);
      press(overlay);
      press(toolbar);
      expect(hook.result.current.editingId).toBe('a');
      press(document.body);
      expect(hook.result.current.editingId).toBeNull();
    }
  });

  it(`ends an edit in a ${mode} shadow root on a press on the host's own box`, () => {
    const { hook, press, root } = editInShadow(mode);
    press(root.host);
    expect(hook.result.current.editingId).toBeNull();
  });

  it(`ends an edit in a ${mode} shadow root when focus lands outside it, and not on its chrome`, () => {
    const { hook, toolbar } = editInShadow(mode);
    act(() => toolbar.focus());
    expect(hook.result.current.editingId).toBe('a');
    const field = document.createElement('input');
    document.body.appendChild(field);
    act(() => field.focus());
    expect(hook.result.current.editingId).toBeNull();
    expect(document.activeElement).toBe(field);
  });
}
