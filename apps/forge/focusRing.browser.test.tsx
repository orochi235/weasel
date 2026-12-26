/** The focus-ring sweep against real CSS and real pictures: what jsdom's stand-ins in a11y.ring.test.ts cannot paint. */
import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type Browser, unringed } from './a11y.ring';

const browser: Browser = { page, userEvent };
let host: HTMLElement;
let sheet: HTMLStyleElement;

beforeEach(() => {
  sheet = document.head.appendChild(document.createElement('style'));
  host = document.body.appendChild(document.createElement('div'));
  host.style.padding = '40px';
});

afterEach(() => {
  (document.activeElement as HTMLElement | null)?.blur();
  host.remove();
  sheet.remove();
  for (const el of document.querySelectorAll('[data-portal]')) el.remove();
});

/** Mounts `html` in the host under `css`; every control in it drops the browser's own focus ring. */
const mount = (css: string, html: string) => {
  sheet.textContent = `button, input { outline: none; } ${css}`;
  host.innerHTML = html;
};

describe('the focus-ring sweep in a browser', () => {
  it('finds a ring a field wrapper draws two levels above its input, far from it', async () => {
    mount(
      '.field { padding: 24px; } .field:focus-within { outline: 2px solid black; }',
      '<div class="field"><div class="inner"><input aria-label="name"></div></div>',
    );
    expect(await unringed(host, browser)).toEqual([]);
  });

  it("finds a ring a wrapper's ::after draws outside the control", async () => {
    mount(
      '.wrap { position: relative; display: inline-block; } .wrap:focus-within::after { content: ""; position: absolute; inset: -10px; border: 2px solid black; }',
      '<span class="wrap"><button>go</button></span>',
    );
    expect(await unringed(host, browser)).toEqual([]);
  });

  it('counts neither an animation beside a stop nor text selected on focus as its ring', async () => {
    mount(
      '@keyframes spin { to { transform: rotate(360deg); } } .spinner { display: inline-block; width: 20px; height: 20px; background: black; animation: spin 1s linear infinite; }',
      '<div><input aria-label="plain"><span class="spinner"></span></div><input aria-label="selects" value="some text">',
    );
    const selects = host.querySelector<HTMLInputElement>('[aria-label="selects"]')!;
    selects.addEventListener('focus', () => selects.select());
    expect(await unringed(host, browser)).toEqual(['<input> "plain"', '<input> "selects"']);
  });

  it('moves its probe out of a portaled menu that draws its ring while focus is within it', async () => {
    mount('.menu:focus-within { outline: 2px solid black; }', '<button>open</button>');
    const portal = document.body.appendChild(document.createElement('div'));
    portal.dataset.portal = '';
    portal.innerHTML = '<div class="menu" style="padding: 8px"><button>item</button></div>';
    const opener = host.querySelector('button')!;
    opener.addEventListener('focus', () => { opener.style.outline = '2px solid black'; });
    opener.addEventListener('blur', () => { opener.style.outline = ''; });
    expect(await unringed(host, browser)).toEqual([]);
  });

  it('leaves the story where it laid itself out while it walks', async () => {
    mount('button:focus { outline: 2px solid black; }', '<button>first</button>');
    const top = host.getBoundingClientRect().top;
    let during = top;
    const watching: Browser = {
      userEvent,
      page: {
        screenshot: (options) => {
          during = host.getBoundingClientRect().top;
          return browser.page.screenshot(options);
        },
      },
    };
    await unringed(host, watching);
    expect(during).toBe(top);
  });
});
