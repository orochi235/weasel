// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { isInControlWithin } from './controlTarget';
import { pressedElementOf } from './eventElement';
import { focusedControlOwnsKey } from './keyOwner';

afterEach(() => { document.body.innerHTML = ''; });

function pressIn(inner: string): { target: Element; host: Element } {
  document.body.innerHTML = `<div id="host">${inner}</div>`;
  return { target: document.getElementById('t')!, host: document.getElementById('host')! };
}

const KEY_ACTIVATED_ROLES = ['button', 'tab', 'option', 'radio', 'menuitemcheckbox', 'menuitemradio'];

describe('isInControlWithin', () => {
  it.each([
    '<button><i id="t"></i></button>',
    '<div contenteditable="true"><i id="t"></i></div>',
    '<div contenteditable="plaintext-only"><i id="t"></i></div>',
    '<div contenteditable="True"><i id="t"></i></div>',
    '<div contenteditable="PLAINTEXT-ONLY"><i id="t"></i></div>',
    '<details><summary><i id="t"></i></summary></details>',
    '<audio controls id="t"></audio>',
    '<video controls id="t"></video>',
    ...KEY_ACTIVATED_ROLES.map((r) => `<div role="${r}"><i id="t"></i></div>`),
    ...['combobox', 'scrollbar', 'searchbox', 'slider', 'spinbutton', 'textbox'].map(
      (r) => `<div role="${r}"><i id="t"></i></div>`,
    ),
  ])('is true for a press inside %s', (inner) => {
    const { target, host } = pressIn(inner);
    expect(isInControlWithin(target, host)).toBe(true);
  });

  it('is true for a press on a label that activates a control, wrapped or named by `for`', () => {
    const wrapped = pressIn('<label><input type="checkbox"> <i id="t">Visible</i></label>');
    expect(isInControlWithin(wrapped.target, wrapped.host)).toBe(true);
    const named = pressIn('<label for="c"><i id="t">Visible</i></label><input id="c" type="checkbox">');
    expect(isInControlWithin(named.target, named.host)).toBe(true);
  });

  it('is false for a press on a label that names no control', () => {
    const { target, host } = pressIn('<label><i id="t">Visible</i></label>');
    expect(isInControlWithin(target, host)).toBe(false);
  });

  it('is false for a press on plain content, or on the host itself', () => {
    const { target, host } = pressIn('<span><i id="t"></i></span>');
    expect(isInControlWithin(target, host)).toBe(false);
    host.setAttribute('role', 'button');
    expect(isInControlWithin(host, host)).toBe(false);
  });

  it.each(['<summary id="t"></summary>', ...KEY_ACTIVATED_ROLES.map((r) => `<div role="${r}" id="t"></div>`)])(
    'agrees with focusedControlOwnsKey that %s is a control',
    (html) => {
      const { target, host } = pressIn(html);
      const owns = [' ', 'Enter'].some((key) => {
        const e = new KeyboardEvent('keydown', { key, bubbles: true });
        target.dispatchEvent(e);
        return focusedControlOwnsKey(e);
      });
      expect(owns).toBe(true);
      expect(isInControlWithin(target, host)).toBe(true);
    },
  );
});

describe('isInControlWithin, for a press inside an open shadow root', () => {
  if (!customElements.get('x-shadow-press')) {
    customElements.define('x-shadow-press', class extends HTMLElement {
      constructor() { super(); this.attachShadow({ mode: 'open' }); }
    });
  }

  /** What the host's own pointerdown listener decides, where the event names the shadow host. */
  function pressFromHost(html: string, around = (custom: string) => custom): { target: EventTarget | null; owned: boolean } {
    document.body.innerHTML = `<div id="host">${around('<x-shadow-press></x-shadow-press>')}</div>`;
    const host = document.getElementById('host')!;
    const custom = host.querySelector('x-shadow-press')!;
    custom.shadowRoot!.innerHTML = html;
    let seen = { target: null as EventTarget | null, owned: false };
    host.addEventListener('pointerdown', (e) => {
      seen = { target: e.target, owned: isInControlWithin(pressedElementOf(e), host) };
    });
    custom.shadowRoot!.getElementById('t')!.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
    expect(seen.target).toBe(custom);
    return seen;
  }

  it('leaves a press on a button in the root to the button', () => {
    expect(pressFromHost('<button id="t"></button>').owned).toBe(true);
    expect(pressFromHost('<button><i id="t"></i></button>').owned).toBe(true);
  });

  it('leaves a press in the root to a control around its host', () => {
    expect(pressFromHost('<span id="t"></span>', (c) => `<button>${c}</button>`).owned).toBe(true);
  });

  it('leaves a press on slotted content to a button in the root around its slot', () => {
    document.body.innerHTML = '<div id="host"><x-shadow-press><span id="t">label</span></x-shadow-press></div>';
    const host = document.getElementById('host')!;
    host.querySelector('x-shadow-press')!.shadowRoot!.innerHTML = '<button><slot></slot></button>';
    expect(isInControlWithin(document.getElementById('t'), host)).toBe(true);
  });

  it('takes a press on plain content in the root', () => {
    expect(pressFromHost('<span id="t"></span>').owned).toBe(false);
  });

  it('finds a control in the root from the element itself', () => {
    document.body.innerHTML = '<div id="host"><x-shadow-press></x-shadow-press></div>';
    const host = document.getElementById('host')!;
    const root = host.querySelector('x-shadow-press')!.shadowRoot!;
    root.innerHTML = '<button><i id="t"></i></button>';
    expect(isInControlWithin(root.getElementById('t'), host)).toBe(true);
  });
});

describe('isInControlWithin, in another document', () => {
  it('finds the control a target sits in', () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    doc.body.innerHTML = '<div id="host"><button><i id="t"></i></button></div>';
    expect(isInControlWithin(doc.getElementById('t'), doc.getElementById('host')!)).toBe(true);
  });
});
