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

  it.each([
    ['a closed native dialog', () => document.createElement('dialog')],
    ['a hidden element', () => Object.assign(document.createElement('div'), { hidden: true })],
  ])('takes nothing from %s beside the dialog', (_what, make) => {
    const { button } = page({ inert: '' });
    document.body.append(make());
    expect(inModalOver(button, null)).toBe(true);
    document.body.firstElementChild!.remove();
    expect(inModalOver(button, null)).toBe(false);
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

  it.each(['aria-hidden', 'inert'])('is not modal when an %s wrapper holds both, until a hidden branch inside it holds the canvas alone', (attr) => {
    const { canvas, button, dialog } = page({});
    const wrap = document.createElement('div');
    wrap.setAttribute(attr, 'true');
    const branch = canvas.parentElement!;
    branch.before(wrap);
    wrap.append(branch, dialog);
    expect(inModalOver(button, canvas)).toBe(false);
    branch.setAttribute(attr, 'true');
    expect(inModalOver(button, canvas)).toBe(true);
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
  Object.assign(dialog, { matches: (selector: string) => selector === ':modal' || matches(selector) });
  expect(inModalOver(doc.querySelector('button'), doc.querySelector('canvas'))).toBe(true);
});

describe('inModalOver around slots', () => {
  function el(tag: string, attrs: Record<string, string> = {}, ...children: Element[]): HTMLElement {
    const made = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) made.setAttribute(k, v);
    made.append(...children);
    return made;
  }

  it('finds the modal around a slot in a closed shadow root that also holds the canvas', () => {
    const button = el('button');
    const canvas = el('canvas');
    const dialog = el('div', { role: 'dialog', 'aria-modal': 'true' }, el('slot'));
    const host = el('div', {}, button);
    host.attachShadow({ mode: 'closed' }).append(canvas, dialog);
    document.body.append(host);
    expect(inModalOver(button, canvas)).toBe(true);
    dialog.append(canvas);
    expect(inModalOver(button, canvas)).toBe(false);
  });

  it('finds that modal through a slot forwarded from one closed shadow root to another', () => {
    const button = el('button');
    const canvas = el('canvas');
    const outer = el('div', {}, button);
    const inner = el('div', {}, el('slot'));
    outer.attachShadow({ mode: 'closed' }).append(inner);
    inner.attachShadow({ mode: 'closed' }).append(canvas, el('div', { role: 'dialog', 'aria-modal': 'true' }, el('slot')));
    document.body.append(outer);
    expect(inModalOver(button, canvas)).toBe(true);
  });

  it('counts the hidden page around a dialog forwarded through two slots', () => {
    const button = el('button');
    const outer = el('div', {}, el('div', { role: 'dialog' }, button));
    const inner = el('div', {}, el('slot'));
    outer.attachShadow({ mode: 'open' }).append(inner);
    inner.attachShadow({ mode: 'open' }).append(el('slot'));
    const beside = el('main', { 'aria-hidden': 'true' });
    document.body.append(beside, outer);
    expect(inModalOver(button, null)).toBe(true);
    beside.removeAttribute('aria-hidden');
    expect(inModalOver(button, null)).toBe(false);
  });

  /** A component whose shadow root holds a dialog beside a slot for the page, `background` assigned to it. */
  function besideSlot(background: Element) {
    const button = el('button');
    const host = el('div', {}, background);
    host.attachShadow({ mode: 'open' }).append(el('slot'), el('div', { role: 'dialog' }, button));
    document.body.append(host);
    return button;
  }

  it('judges a slot beside the dialog by what is assigned to it', () => {
    const background = el('div', { inert: '' });
    const button = besideSlot(background);
    expect(inModalOver(button, null)).toBe(true);
    background.removeAttribute('inert');
    expect(inModalOver(button, null)).toBe(false);
  });

  it('is modal over a canvas in a hidden element assigned to a slot beside the dialog', () => {
    const canvas = el('canvas');
    const background = el('div', { inert: '' }, canvas);
    const button = besideSlot(background);
    expect(inModalOver(button, canvas)).toBe(true);
    background.removeAttribute('inert');
    expect(inModalOver(button, canvas)).toBe(false);
  });

  it('judges a slot with nothing assigned by its fallback content, and an empty one not at all', () => {
    const button = el('button');
    const host = el('div');
    const fallback = el('div', { inert: '' });
    host.attachShadow({ mode: 'open' }).append(el('slot'), el('slot', { name: 'page' }, fallback), el('div', { role: 'dialog' }, button));
    document.body.append(host);
    expect(inModalOver(button, null)).toBe(true);
    fallback.remove();
    expect(inModalOver(button, null)).toBe(false);
  });
});

describe('inModalOver for a canvas that is itself aria-hidden, beside the dialog', () => {
  function besideCanvas() {
    const { canvas, button, dialog } = page({});
    const other = canvas.parentElement!;
    canvas.setAttribute('aria-hidden', 'true');
    dialog.before(canvas);
    return { canvas, button, other };
  }

  it('is not modal while something else beside the dialog is still visible', () => {
    const { canvas, button } = besideCanvas();
    expect(inModalOver(button, canvas)).toBe(false);
  });

  it('is modal once everything beside the dialog is hidden', () => {
    const { canvas, button, other } = besideCanvas();
    other.setAttribute('aria-hidden', 'true');
    expect(inModalOver(button, canvas)).toBe(true);
  });

  it('is modal when the canvas is inert', () => {
    const { canvas, button } = besideCanvas();
    canvas.setAttribute('inert', '');
    expect(inModalOver(button, canvas)).toBe(true);
  });
});
