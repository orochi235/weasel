// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { focusedControlOwnsKey, isEditableTarget, textOwnsChord } from './keyOwner';

function el(html: string): Element {
  const host = document.createElement('div');
  host.innerHTML = html;
  return host.firstElementChild!;
}

function keyOn(target: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  document.body.appendChild(target);
  const e = new KeyboardEvent('keydown', { key, bubbles: true, ...init });
  target.dispatchEvent(e);
  target.remove();
  return e;
}

describe('isEditableTarget', () => {
  it('is true for the elements a person types text into', () => {
    expect(isEditableTarget(el('<input>'))).toBe(true);
    expect(isEditableTarget(el('<input type="bogus">'))).toBe(true);
    expect(isEditableTarget(el('<textarea></textarea>'))).toBe(true);
    expect(isEditableTarget(el('<div contenteditable="true"></div>'))).toBe(true);
    expect(isEditableTarget(el('<div contenteditable></div>'))).toBe(true);
    expect(isEditableTarget(el('<div contenteditable="plaintext-only"></div>'))).toBe(true);
    expect(isEditableTarget(el('<div contenteditable="TRUE"></div>'))).toBe(true);
  });

  it('reads an SVG element inside an editable region as editable, and one inside a non-editable island as not', () => {
    const svgIn = (attrs: string) => el(`<div ${attrs}><svg><text tabindex="0">a</text></svg></div>`).querySelector('text');
    expect(isEditableTarget(svgIn('contenteditable="true"'))).toBe(true);
    expect(isEditableTarget(svgIn(''))).toBe(false);
    const island = el('<div contenteditable><span contenteditable="false"><svg><text>a</text></svg></span></div>');
    expect(isEditableTarget(island.querySelector('text'))).toBe(false);
  });

  it.each(['text', 'search', 'email', 'url', 'tel', 'password', 'number', 'date', 'datetime-local', 'month', 'week', 'time'])(
    'is true for an input of type %s',
    (type) => { expect(isEditableTarget(el(`<input type="${type}">`))).toBe(true); },
  );

  it.each(['checkbox', 'radio', 'button', 'submit', 'reset', 'image', 'range', 'color', 'file', 'hidden'])(
    'is false for an input of type %s, which takes no typed text',
    (type) => { expect(isEditableTarget(el(`<input type="${type}">`))).toBe(false); },
  );

  it('is false for a select, which takes no text', () => {
    expect(isEditableTarget(el('<select><option>a</option></select>'))).toBe(false);
  });

  it('is false for a plain element and for no target', () => {
    expect(isEditableTarget(el('<div></div>'))).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });
});

describe('focusedControlOwnsKey', () => {
  const select = () => el('<select><option>a</option></select>');

  it('gives Space and Enter to a control they activate', () => {
    expect(focusedControlOwnsKey(keyOn(el('<button></button>'), ' '))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(el('<button></button>'), 'Enter'))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(el('<button></button>'), 'x'))).toBe(false);
  });

  it('gives each control only the key that activates it: Space to a toggle, Enter to a link', () => {
    const spaceOnly = ['<input type="checkbox">', '<input type="radio">', '<div role="checkbox"></div>',
      '<div role="switch"></div>', '<div role="radio"></div>'];
    for (const html of spaceOnly) {
      expect(focusedControlOwnsKey(keyOn(el(html), ' ')), `Space on ${html}`).toBe(true);
      expect(focusedControlOwnsKey(keyOn(el(html), 'Enter')), `Enter on ${html}`).toBe(false);
    }
    for (const html of ['<a href="#x"></a>', '<span role="link"></span>']) {
      expect(focusedControlOwnsKey(keyOn(el(html), 'Enter')), `Enter on ${html}`).toBe(true);
      expect(focusedControlOwnsKey(keyOn(el(html), ' ')), `Space on ${html}`).toBe(false);
    }
  });

  it('gives Enter to a checkbox or radio in a form, which submits it', () => {
    const form = el('<form><input type="checkbox"><input type="radio"></form>');
    document.body.appendChild(form);
    for (const input of form.querySelectorAll('input')) {
      const e = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
      input.dispatchEvent(e);
      expect(focusedControlOwnsKey(e)).toBe(true);
    }
    form.remove();
  });

  it('gives Space and Enter to the inputs that open a picker or submit on them', () => {
    for (const type of ['file', 'color', 'image']) {
      for (const key of [' ', 'Enter']) {
        expect(focusedControlOwnsKey(keyOn(el(`<input type="${type}">`), key)), `${key} on ${type}`).toBe(true);
      }
    }
  });

  it('gives a select its type-ahead and its navigation keys', () => {
    expect(focusedControlOwnsKey(keyOn(select(), 'x'))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(select(), 'X', { shiftKey: true }))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(select(), 'ArrowDown'))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(select(), 'Home'))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(select(), '\u{10428}'))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(select(), 'Escape'))).toBe(false);
  });

  it('gives a range its navigation keys and a radio its arrows, but no modifier chord or Delete', () => {
    const range = () => el('<input type="range">');
    const radio = () => el('<input type="radio">');
    expect(focusedControlOwnsKey(keyOn(range(), 'ArrowLeft'))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(range(), 'PageUp'))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(radio(), 'ArrowDown'))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(radio(), 'Home'))).toBe(false);
    expect(focusedControlOwnsKey(keyOn(range(), 'Backspace'))).toBe(false);
    expect(focusedControlOwnsKey(keyOn(range(), 'z', { metaKey: true }))).toBe(false);
    expect(focusedControlOwnsKey(keyOn(el('<input type="checkbox">'), 'z', { metaKey: true }))).toBe(false);
  });

  it('gives an ARIA slider, spin button, and radio the keys their native counterparts own', () => {
    expect(focusedControlOwnsKey(keyOn(el('<div role="slider" tabindex="0"></div>'), 'ArrowLeft'))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(el('<div role="spinbutton" tabindex="0"></div>'), 'PageDown'))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(el('<div role="radio" tabindex="0"></div>'), 'ArrowRight'))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(el('<div role="slider" tabindex="0"></div>'), 'z', { ctrlKey: true }))).toBe(false);
  });

  it('gives a media element showing its controls the keys that play, seek, and set its volume', () => {
    for (const tag of ['audio', 'video']) {
      for (const key of [' ', 'ArrowLeft', 'ArrowUp', 'Home']) {
        expect(focusedControlOwnsKey(keyOn(el(`<${tag} controls tabindex="0"></${tag}>`), key))).toBe(true);
      }
      expect(focusedControlOwnsKey(keyOn(el(`<${tag} tabindex="0"></${tag}>`), 'ArrowLeft'))).toBe(false);
      expect(focusedControlOwnsKey(keyOn(el(`<${tag} controls tabindex="0"></${tag}>`), 'z', { ctrlKey: true }))).toBe(false);
    }
  });

  it('gives a select the character AltGr typed, and no real Ctrl+Alt chord', () => {
    const chord = { ctrlKey: true, altKey: true };
    expect(focusedControlOwnsKey(keyOn(select(), 'ł', { ...chord, code: 'KeyL', modifierAltGraph: true }))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(select(), 'k', { ...chord, code: 'KeyK' }))).toBe(false);
  });

  it('leaves a select no claim on Delete, Escape, or a modifier chord', () => {
    expect(focusedControlOwnsKey(keyOn(select(), 'Delete'))).toBe(false);
    expect(focusedControlOwnsKey(keyOn(select(), 'Backspace'))).toBe(false);
    expect(focusedControlOwnsKey(keyOn(select(), 'Escape'))).toBe(false);
    expect(focusedControlOwnsKey(keyOn(select(), 'z', { metaKey: true }))).toBe(false);
    expect(focusedControlOwnsKey(keyOn(select(), 'z', { ctrlKey: true }))).toBe(false);
    expect(focusedControlOwnsKey(keyOn(select(), 'Enter', { ctrlKey: true }))).toBe(false);
    expect(focusedControlOwnsKey(keyOn(select(), ' ', { metaKey: true }))).toBe(false);
    expect(focusedControlOwnsKey(keyOn(select(), 'Enter'))).toBe(true);
    expect(focusedControlOwnsKey(keyOn(select(), ' '))).toBe(true);
  });
});

describe('focusedControlOwnsKey around the focus', () => {
  /** The verdict for `key` typed on the `[data-focus]` element of `html`, asked by the handler on `within`. */
  function owns(html: string, key: string, init: KeyboardEventInit = {}, within?: string): boolean {
    const root = document.body.appendChild(el(html));
    const e = new KeyboardEvent('keydown', { key, bubbles: true, ...init });
    (root.matches('[data-focus]') ? root : root.querySelector('[data-focus]')!).dispatchEvent(e);
    const verdict = focusedControlOwnsKey(e, within === undefined ? null : root.closest(within) ?? root.querySelector(within));
    root.remove();
    return verdict;
  }

  it('gives Space and Enter to the nearest control around a focused child that either activates', () => {
    for (const html of ['<details><summary><span tabindex="0" data-focus></span></summary></details>',
      '<div role="button"><span tabindex="0" data-focus></span></div>']) {
      expect(owns(html, ' ')).toBe(true);
      expect(owns(html, 'Enter')).toBe(true);
      expect(owns(html, 'x')).toBe(false);
    }
    expect(owns('<div role="option"><a href="#x" data-focus></a></div>', ' ')).toBe(false);
    expect(owns('<div role="option"><input data-focus></div>', 'Enter', { ctrlKey: true })).toBe(false);
  });

  it.each(['tablist', 'menubar', 'listbox', 'radiogroup', 'tree', 'treegrid', 'grid', 'toolbar'])(
    'gives the unmodified arrows, Home, and End to a %s around the focus', (role) => {
      const html = `<div role="${role}"><div tabindex="0" data-focus></div></div>`;
      for (const key of ['ArrowLeft', 'ArrowDown', 'Home', 'End']) expect(owns(html, key), key).toBe(true);
      for (const mod of ['shiftKey', 'altKey', 'ctrlKey', 'metaKey']) expect(owns(html, 'ArrowLeft', { [mod]: true }), mod).toBe(false);
      expect(owns(html, 'Delete')).toBe(false);
      expect(owns(html, 'Escape')).toBe(role === 'menubar');
    });

  it('leaves the keys of a composite to a handler on it or inside it', () => {
    const html = '<div role="grid"><canvas tabindex="0" data-focus></canvas></div>';
    expect(owns(html, 'ArrowLeft')).toBe(true);
    expect(owns(html, 'ArrowLeft', {}, 'canvas')).toBe(false);
    expect(owns(html, 'ArrowLeft', {}, '[role="grid"]')).toBe(false);
  });
});

describe('textOwnsChord', () => {
  const k = { ctrlKey: false, metaKey: false };
  it('gives a Mac its Ctrl chords, Cmd held or not deciding', () => {
    expect(textOwnsChord({ ...k, ctrlKey: true }, true)).toBe(true);
    expect(textOwnsChord({ ctrlKey: true, metaKey: true }, true)).toBe(false);
    expect(textOwnsChord({ ...k, metaKey: true }, true)).toBe(false);
    expect(textOwnsChord(k, true)).toBe(false);
  });

  it('gives the text no chord off a Mac, where Ctrl is mod', () => {
    expect(textOwnsChord({ ...k, ctrlKey: true }, false)).toBe(false);
  });
});

describe('an element in an XHTML document', () => {
  function xhtml(body: string): Element {
    const doc = new DOMParser().parseFromString(
      `<html xmlns="http://www.w3.org/1999/xhtml"><body>${body}</body></html>`, 'application/xhtml+xml',
    );
    return doc.body.firstElementChild!;
  }
  const key = (target: Element, k: string): KeyboardEvent => {
    const e = new KeyboardEvent('keydown', { key: k, bubbles: true });
    target.dispatchEvent(e);
    return e;
  };

  it('is editable, and owns the keys it owns in an HTML document, though its tag name is lowercase', () => {
    expect(isEditableTarget(xhtml('<input/>'))).toBe(true);
    expect(isEditableTarget(xhtml('<textarea></textarea>'))).toBe(true);
    expect(focusedControlOwnsKey(key(xhtml('<input type="range"/>'), 'ArrowLeft'))).toBe(true);
    expect(focusedControlOwnsKey(key(xhtml('<select></select>'), 'a'))).toBe(true);
  });

  it('owns its activation keys however its type is spelled', () => {
    expect(focusedControlOwnsKey(key(xhtml('<input type="CHECKBOX"/>'), ' '))).toBe(true);
    expect(focusedControlOwnsKey(key(xhtml('<input type="CHECKBOX"/>'), 'Enter'))).toBe(false);
    expect(focusedControlOwnsKey(key(xhtml('<input type="SUBMIT"/>'), 'Enter'))).toBe(true);
  });
});

describe('an element in another document', () => {
  function inFrame(html: string): { target: Element; key: (key: string) => KeyboardEvent; done: () => void } {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    doc.body.innerHTML = html;
    const target = doc.body.firstElementChild!;
    const Keyboard = (frame.contentWindow as unknown as typeof globalThis).KeyboardEvent;
    const key = (k: string) => {
      const e = new Keyboard('keydown', { key: k, bubbles: true });
      target.dispatchEvent(e);
      return e;
    };
    return { target, key, done: () => frame.remove() };
  }

  it('is editable, and owns the keys it owns in this document', () => {
    const field = inFrame('<input>');
    expect(isEditableTarget(field.target)).toBe(true);
    field.done();
    const button = inFrame('<button></button>');
    expect(focusedControlOwnsKey(button.key(' '))).toBe(true);
    button.done();
    const select = inFrame('<select></select>');
    expect(focusedControlOwnsKey(select.key('a'))).toBe(true);
    select.done();
    const range = inFrame('<input type="range">');
    expect(focusedControlOwnsKey(range.key('ArrowUp'))).toBe(true);
    range.done();
    const check = inFrame('<form><input type="checkbox"></form>');
    const box = check.target.firstElementChild!;
    const e = new (box.ownerDocument.defaultView as unknown as typeof globalThis).KeyboardEvent('keydown', { key: 'Enter' });
    box.dispatchEvent(e);
    expect(focusedControlOwnsKey(e)).toBe(true);
    check.done();
  });
});

describe('a control focused inside an open shadow root', () => {
  if (!customElements.get('x-shadow-control')) {
    customElements.define('x-shadow-control', class extends HTMLElement {
      constructor() { super(); this.attachShadow({ mode: 'open' }); }
    });
  }

  /** The verdict a document-level listener reaches, where the event names the outermost host. */
  function ownsFromDocument(html: string, key: string, nested = false): boolean {
    const outer = document.createElement('x-shadow-control');
    document.body.appendChild(outer);
    let root = outer.shadowRoot!;
    if (nested) {
      const inner = document.createElement('x-shadow-control');
      root.appendChild(inner);
      root = inner.shadowRoot!;
    }
    root.innerHTML = html;
    const control = root.firstElementChild as HTMLElement;
    control.focus();
    let owns: boolean | null = null;
    let target: EventTarget | null = null;
    const listen = (e: KeyboardEvent) => { target = e.target; owns = focusedControlOwnsKey(e); };
    document.addEventListener('keydown', listen);
    control.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, composed: true }));
    document.removeEventListener('keydown', listen);
    outer.remove();
    expect(target).toBe(outer);
    return owns!;
  }

  it('gives Space to a button, a letter to a select, and an arrow to a range', () => {
    expect(ownsFromDocument('<button></button>', ' ')).toBe(true);
    expect(ownsFromDocument('<select><option>a</option></select>', 'a')).toBe(true);
    expect(ownsFromDocument('<input type="range">', 'ArrowLeft')).toBe(true);
  });

  it('follows focus through nested shadow roots', () => {
    expect(ownsFromDocument('<button></button>', ' ', true)).toBe(true);
    expect(ownsFromDocument('<input type="range">', 'ArrowLeft', true)).toBe(true);
  });

  it('leaves the page a key the control does not own', () => {
    expect(ownsFromDocument('<button></button>', 'x')).toBe(false);
  });
});
