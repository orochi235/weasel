import { afterEach, describe, expect, it } from 'vitest';
import { inModalOver } from './modal';

afterEach(() => { document.body.replaceChildren(); });

/** `body > [page] + [dialog > button]`, the page holding a canvas: how a portaled modal sits. */
function page(pageAttrs: Record<string, string>): { canvas: HTMLCanvasElement; button: HTMLButtonElement; dialog: HTMLElement } {
  const root = document.createElement('div');
  for (const [k, v] of Object.entries(pageAttrs)) root.setAttribute(k, v);
  const canvas = document.createElement('canvas');
  root.append(canvas);
  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  const button = document.createElement('button');
  dialog.append(button);
  document.body.append(root, dialog);
  return { canvas, button, dialog };
}

describe('inModalOver for a dialog that hides the page instead of setting aria-modal', () => {
  it.each(['aria-hidden', 'inert'])('counts as modal with no canvas when the page outside the dialog is %s', (attr) => {
    const { button } = page({ [attr]: attr === 'inert' ? '' : 'true' });
    expect(inModalOver(button, null)).toBe(true);
  });

  it('is not modal with no canvas when the page outside the dialog is visible', () => {
    const { button } = page({});
    expect(inModalOver(button, null)).toBe(false);
  });

  it('is not modal when only a wrapper deep inside the page hides the canvas', () => {
    const { canvas, button } = page({});
    const wrap = document.createElement('div');
    wrap.setAttribute('aria-hidden', 'true');
    canvas.replaceWith(wrap);
    wrap.append(canvas);
    expect(inModalOver(button, canvas)).toBe(false);
  });

  it('counts as modal when the hidden element holding the canvas sits beside the dialog', () => {
    const { canvas, button } = page({ 'aria-hidden': 'true' });
    expect(inModalOver(button, canvas)).toBe(true);
  });
});

describe('inModalOver across a shadow root', () => {
  it('finds the modal dialog around the host of a shadow root the focused field sits in', () => {
    const canvas = document.createElement('canvas');
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    const host = document.createElement('div');
    dialog.append(host);
    const field = document.createElement('input');
    host.attachShadow({ mode: 'open' }).append(field);
    document.body.append(canvas, dialog);
    expect(inModalOver(field, canvas)).toBe(true);
  });

  it('leaves the keys to a canvas inside a shadow root in the dialog', () => {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    const host = document.createElement('div');
    dialog.append(host);
    const canvas = document.createElement('canvas');
    const field = document.createElement('input');
    host.attachShadow({ mode: 'open' }).append(canvas, field);
    document.body.append(dialog);
    expect(inModalOver(field, canvas)).toBe(false);
  });

  it('counts as modal when an aria-hidden host beside the dialog holds the canvas in its shadow root', () => {
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    host.attachShadow({ mode: 'open' }).append(canvas);
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    const button = document.createElement('button');
    dialog.append(button);
    document.body.append(host, dialog);
    expect(inModalOver(button, canvas)).toBe(true);
  });
});

it('counts the hidden page around a dialog inside a shadow root', () => {
  const { button, dialog } = page({ inert: '' });
  const host = document.createElement('div');
  dialog.replaceWith(host);
  host.attachShadow({ mode: 'open' }).append(dialog);
  expect(inModalOver(button, null)).toBe(true);
});

describe('inModalOver for a native dialog not opened with showModal', () => {
  /** The page of `page`, its dialog a native one opened with `show()`. */
  function nativePage(pageAttrs: Record<string, string>) {
    const { canvas, button, dialog } = page(pageAttrs);
    const native = document.createElement('dialog');
    native.setAttribute('open', '');
    native.append(button);
    dialog.replaceWith(native);
    return { canvas, button, native };
  }

  it('is modal with aria-modal, though it declares no role', () => {
    const { canvas, button, native } = nativePage({});
    native.setAttribute('aria-modal', 'true');
    expect(inModalOver(button, canvas)).toBe(true);
  });

  it('is modal when it hides the page around it', () => {
    const { canvas, button } = nativePage({ inert: '' });
    expect(inModalOver(button, canvas)).toBe(true);
    expect(inModalOver(button, null)).toBe(true);
  });

  it('is not modal with neither', () => {
    const { canvas, button } = nativePage({});
    expect(inModalOver(button, canvas)).toBe(false);
  });
});

it('finds a dialog opened with showModal in an XHTML document, whose tag names are lowercase', () => {
  const doc = new DOMParser().parseFromString(
    '<html xmlns="http://www.w3.org/1999/xhtml"><body><canvas/><dialog><button/></dialog></body></html>', 'application/xhtml+xml',
  );
  const dialog = doc.querySelector('dialog')!;
  // jsdom has no `:modal`.
  const matches = dialog.matches.bind(dialog);
  dialog.matches = (selector: string) => selector === ':modal' || matches(selector);
  expect(inModalOver(doc.querySelector('button'), doc.querySelector('canvas'))).toBe(true);
});
