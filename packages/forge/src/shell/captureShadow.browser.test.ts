import { afterEach, expect, test } from 'vitest';
import { captureHost } from '@weasel-js/forge/testing/shell';
import { pictureOf, storyHost } from './capturePicture.fixture';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanups.splice(0)) fn();
});

function attached<E extends Element>(el: E): E {
  document.body.append(el);
  cleanups.push(() => el.remove());
  return el;
}

// Only a real browser cascades a shadow root's scoped rules, which the capture has to restate.
test("a capture keeps the styles a web component's shadow root scoped to it, and leaks none of them", async () => {
  const host = attached(document.createElement('div'));
  host.innerHTML = '<x-badge><b>slotted</b></x-badge><span class="label">outside</span>';
  host.querySelector('x-badge')!.attachShadow({ mode: 'open' }).innerHTML =
    '<style>:host{display:block;padding:7px}.label{color:rgb(1, 2, 3)}.label::before{content:"*";color:rgb(7, 8, 9)}' +
    '::slotted(b){color:rgb(4, 5, 6)}</style><span class="label">inside</span><span class="plain">plain</span><slot></slot>';

  const markup = (await captureHost(host)).markup;
  const picture = new DOMParser().parseFromString(markup, 'image/svg+xml');
  // Only what differs from a bare element of the tag is written: a plain element carries no style, and the picture's
  // inline styles stay a few declarations each (a rendered box adds its used sizes) rather than every computed property.
  expect(picture.querySelector('.plain')?.getAttribute('style')).toBeNull();
  const inline = Array.from(picture.querySelectorAll('[data-fg-flat] [style]'), (el) => el.getAttribute('style') ?? '');
  expect(inline.join('')).not.toBe('');
  for (const style of inline) expect(style.split(';').filter((d) => d.trim()).length).toBeLessThanOrEqual(16);

  const root = attached(document.importNode(picture.querySelector('[data-fg-capture]')!, true));
  const [inside, outside] = Array.from(root.querySelectorAll<HTMLElement>('.label'));

  expect(getComputedStyle(root.querySelector('x-badge')!).paddingTop).toBe('7px');
  expect(getComputedStyle(inside!).color).toBe('rgb(1, 2, 3)');
  expect(getComputedStyle(inside!, '::before').content).toBe('"*"');
  expect(getComputedStyle(inside!, '::before').color).toBe('rgb(7, 8, 9)');
  expect(getComputedStyle(root.querySelector('b')!).color).toBe('rgb(4, 5, 6)');
  // The shadow root's own sheet is not carried, so its `.label` rule reaches nothing outside the component.
  expect(getComputedStyle(outside!).color).not.toBe('rgb(1, 2, 3)');
});

/**
 * Every property of `el` but those of motion, which a capture leaves out so nothing starts over in the picture, the
 * window-drag region, which draws nothing, and the `text-decoration` shorthand, whose longhands are here.
 */
function computedOf(el: Element): Record<string, string> {
  const style = getComputedStyle(el);
  const names = Array.from(style).filter((name) => !/^(animation|transition|(-webkit-)?app-region|text-decoration$)/.test(name));
  return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]));
}

test('each element a capture flattens computes the style it has live, whatever set it', async () => {
  // Rules of the document's, which reach no shadow root but would reach the flattened copy.
  attached(document.createElement('style')).textContent =
    'p,span,li,bdo{direction:rtl !important;unicode-bidi:bidi-override}summary{display:block}q::before{content:"!"}';
  const host = attached(document.createElement('div'));
  host.style.color = 'rgb(0, 0, 0)';
  host.innerHTML = '<x-all></x-all>';
  const shadow = host.querySelector('x-all')!.attachShadow({ mode: 'open' });
  shadow.innerHTML =
    '<style>.over{color:inherit !important}[hidden]{display:block}ul{list-style-type:disc;margin:16px 0}summary{display:block}' +
    '[popover]{display:block;position:static}a{color:rgb(0, 0, 0);text-decoration:none;cursor:auto}button{color:ButtonText}q::before,q::after{content:none}</style>' +
    '<p>left to right</p><p dir="rtl">right to left</p><bdo dir="rtl">over</bdo>' +
    '<div><span class="over" style="color:red;animation:none;margin:3px">black</span></div>' +
    '<div hidden>shown</div><div popover="manual">open</div><a href="#x">link</a><q>unquoted</q>' +
    '<ul><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li></ul>' +
    '<details open><summary>one</summary><summary>two</summary></details>' +
    '<input type="text"><input type="checkbox"><input type="button" value="b"><input type="range">' +
    '<fieldset disabled><button>off</button><input type="text"></fieldset><select multiple><option>o</option></select><table><tr><td>t</td></tr></table>';
  const live = Array.from(shadow.querySelectorAll(':not(style)'));
  const picture = new DOMParser().parseFromString((await captureHost(host)).markup, 'image/svg+xml');
  const root = attached(document.importNode(picture.querySelector('[data-fg-capture]')!, true));
  const copies = Array.from(root.querySelectorAll('x-all *'));
  expect(copies.map((el) => el.localName)).toEqual(live.map((el) => el.localName));
  live.forEach((el, i) => expect(computedOf(copies[i]!), `${i}: ${el.outerHTML}`).toEqual(computedOf(el)));
  expect(getComputedStyle(root.querySelector('q')!, '::before').content).toBe('none');
});

test('a capture reads live styles before it adds anything a structural selector could count', async () => {
  const sheet = attached(document.createElement('style'));
  sheet.textContent =
    'x-where{color:rgb(1, 2, 3)}html > div ~ body x-where, html:has(> div) x-where{color:red}' +
    'html > :first-child ~ body:nth-child(2) x-where{padding:7px}';
  const host = attached(document.createElement('div'));
  host.innerHTML = '<x-where></x-where>';
  host.querySelector('x-where')!.attachShadow({ mode: 'open' }).innerHTML = '<p>inside</p>';
  const page = Array.from(document.documentElement.children);
  const picture = new DOMParser().parseFromString((await captureHost(host)).markup, 'image/svg+xml');
  const style = (picture.querySelector('x-where') as unknown as HTMLElement).style;
  expect([style.color, style.paddingTop]).toEqual(['rgb(1, 2, 3)', '7px']);
  expect(Array.from(document.documentElement.children)).toEqual(page);
});

const PSEUDO_RULES: Record<string, [css: string, html: string]> = {
  '::first-letter': ['p{margin:0}p::first-letter{font-size:60px;color:red;float:left;background:rgb(0, 0, 255)}', '<p>Drop cap</p>'],
  '::first-line': ['p{margin:0;width:60px}p::first-line{font-size:40px;background:red}', '<p>one two</p>'],
  '::placeholder': ['input::placeholder,textarea::placeholder{background:red;color:blue}', '<input placeholder="empty"><textarea placeholder="empty"></textarea><input placeholder="full" value="typed">'],
  '::file-selector-button': ['input::file-selector-button{background:red;border:0;color:lime}', '<input type="file">'],
  '::details-content': ['details::details-content{background:red}', '<details open><summary>s</summary>shown</details><details><summary>s</summary>hidden</details>'],
};

test.each(Object.entries(PSEUDO_RULES))("a shadow root's %s is pictured as the same rule in the document is", async (pseudo, [css, html]) => {
  const light = attached(storyHost(`<style>${css}</style>${html}`));
  const inDocument = await pictureOf(light);
  // Taken out, so its rules reach nothing below; one of the document's own names the same part and must not either.
  light.querySelector('style')!.textContent = '';
  attached(document.createElement('style')).textContent = `${html.match(/^<(\w+)/)![1]}${pseudo}{color:lime !important;background:lime !important}`;
  const host = attached(storyHost('<x-part></x-part>'));
  host.querySelector('x-part')!.attachShadow({ mode: 'open' }).innerHTML = `<style>${css}</style>${html}`;
  const flattened = await pictureOf(host);
  const points = Array.from({ length: 1000 }, (_, i) => [(i % 50) * 3, Math.floor(i / 50) * 4] as const);
  const colors = points.map(([x, y]) => inDocument.at(light, x, y));
  expect(colors).toContain('255,0,0');
  // A part's laid-out size is written to a few decimals, which can shift how its glyphs' edges are smoothed.
  const strays = points.filter(([x, y], i) => flattened.at(host, x, y) !== colors[i]);
  expect(strays.length).toBeLessThan(10);
});
