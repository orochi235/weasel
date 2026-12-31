import { afterEach, expect, test } from 'vitest';
import { captureHost } from '@weasel-js/forge/testing/shell';
import { pictureOf, storyHost } from './capturePicture.fixture';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanups.splice(0)) fn();
});

/** A story of `html` under `css`, in the second of two trials, on a page whose root carries an attribute and a font size of its own. */
function trial(css: string, html: string): HTMLElement {
  const root = document.documentElement;
  root.dataset.theme = 'dark';
  root.style.fontSize = '30px';
  const page = document.createElement('div');
  page.innerHTML = `<style>${css}</style><i></i><div class="trial"></div><div class="trial"></div>`;
  document.body.append(page);
  cleanups.push(() => {
    delete root.dataset.theme;
    root.style.fontSize = '';
    page.remove();
  });
  const host = storyHost(html);
  page.lastElementChild!.append(host);
  return host;
}

const [RED, LIME, WHITE] = ['255,0,0', '0,255,0', '255,255,255'];

test('a rule that reaches the story by the root, by where an ancestor sits among its siblings, or by the window is pictured', async () => {
  const host = trial(
    '.box{height:20px;width:20px;background:red}:root[data-theme="dark"] .root{background:lime}.trial:nth-child(4) .nth{background:lime}' +
      '.trial + .trial .after{background:lime}html > body .rem{background:lime;width:2rem}.vw{background:lime;width:calc(100vw - 100vw + 50px)}',
    ['root', 'nth', 'after', 'rem', 'vw'].map((name) => `<div class="box ${name}"></div>`).join(''),
  );
  const picture = await pictureOf(host);
  expect([0, 1, 2, 3, 4].map((i) => picture.at(host, 10, i * 20 + 10))).toEqual([LIME, LIME, LIME, LIME, LIME]);
  expect([picture.at(host, 55, 70), picture.at(host, 65, 70)]).toEqual([LIME, WHITE]);
  expect([picture.at(host, 45, 90), picture.at(host, 55, 90)]).toEqual([LIME, WHITE]);
});

const THUMB = '::-webkit-slider-thumb';

test('the rules for a part of a control are pictured as they apply live', async () => {
  const host = trial(
    `input{appearance:none;display:block;margin:0;width:100px;height:30px;background:white}input${THUMB}{appearance:none;width:1rem;height:30px;background:red}` +
      // The more specific wins though it comes first, and none of the last three applies.
      `:root[data-theme="dark"] .a${THUMB}{background:var(--thumb)}.a${THUMB}{background:red}.card{--thumb:lime}` +
      `@media (min-width:1px){.trial{& .b${THUMB}{background:lime}}}` +
      `.b:disabled${THUMB}{background:red}@media print{.b${THUMB}{background:red !important}}.trial:first-child .b${THUMB}{background:red !important}`,
    '<div class="card"><input class="a" type="range" value="0"></div><input class="b" type="range" value="0"><input type="range" value="0">',
  );
  const picture = await pictureOf(host);
  expect([15, 45, 75].map((y) => picture.at(host, 15, y))).toEqual([LIME, LIME, RED]);
  expect([picture.at(host, 28, 15), picture.at(host, 32, 15)]).toEqual([LIME, WHITE]);
});

test('a shape drawn by a use element takes the color it is used in', async () => {
  const host = trial(
    'svg{display:block;width:20px;height:20px}.defs{height:0}.on{color:lime}',
    '<svg class="defs"><symbol id="fg-t-dot" viewBox="0 0 10 10"><rect width="10" height="10" fill="currentColor"></rect></symbol></svg>' +
      '<svg class="on"><use href="#fg-t-dot"></use></svg><svg viewBox="0 0 10 10"><path d="M0 0H10V10H0Z" fill="red"></path></svg>',
  );
  const picture = await pictureOf(host);
  expect([picture.at(host, 10, 10), picture.at(host, 10, 30)]).toEqual([LIME, RED]);
});

test('shadow sheets style only their own scrollbar and slider parts in a capture', async () => {
  const controls = '<div class="scroll" style="width:100px;height:40px;overflow:scroll;background:white"><div style="height:80px"></div></div>' +
    '<input type="range" value="0" style="appearance:none;display:block;margin:0;width:100px;height:30px;background:white">';
  const host = trial('', `<x-parts class="painted"></x-parts>${controls}`);
  const shadow = host.querySelector('x-parts')!.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<div class="wrap">${controls}</div>`;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`:host(.painted) > .wrap .scroll::-webkit-scrollbar{width:20px;height:0;background:lime}
    :host input${THUMB}{appearance:none;width:20px;height:30px;background:lime}`);
  shadow.adoptedStyleSheets = [sheet];
  const picture = await pictureOf(host);
  const scroller = shadow.querySelector<HTMLElement>('.scroll')!;
  if (scroller.clientWidth < scroller.offsetWidth) {
    expect(picture.at(scroller, 90, 20)).toBe(LIME);
  } else {
    expect((await captureHost(host)).markup).toContain('::-webkit-scrollbar{width: 20px;');
  }
  expect(picture.at(shadow.querySelector('input')!, 10, 15)).toBe(LIME);
  expect(picture.at(host.querySelector('.scroll')!, 90, 20)).not.toBe(LIME);
  expect(picture.at(host.querySelector('input')!, 10, 15)).not.toBe(LIME);
});

test('shadow control parts match sibling selectors after the host child combinator', async () => {
  const host = trial('', '<x-parts></x-parts>');
  const shadow = host.querySelector('x-parts')!.attachShadow({ mode: 'open' });
  shadow.innerHTML = '<label></label><input type="range" value="0" style="appearance:none;display:block;margin:0;width:100px;height:30px;background:white">';
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`:host > label + input${THUMB}{appearance:none;width:20px;height:30px;background:lime}`);
  shadow.adoptedStyleSheets = [sheet];
  const picture = await pictureOf(host);
  expect(picture.at(shadow.querySelector('input')!, 10, 15)).toBe(LIME);
  expect(shadow.adoptedStyleSheets).toEqual([sheet]);
});

test('import supports conditions retain the same control rules in the story and capture', async () => {
  const cssUrl = (css: string) => {
    const url = URL.createObjectURL(new Blob([css], { type: 'text/css' }));
    cleanups.push(() => URL.revokeObjectURL(url));
    return url;
  };
  const green = ['declaration', 'condition', 'selector'].map((name) => cssUrl(`.${name}${THUMB}{background:lime}`));
  const red = cssUrl(`input${THUMB}{background:red!important}`);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssUrl(`
    @import url("${green[0]}") supports(display: grid);
    @import url("${green[1]}") supports(not (display: invalid));
    @import url("${green[2]}") supports(selector(:is(input)));
    @import url("${red}") supports(display: invalid);
    input{appearance:none;display:block;margin:0;width:100px;height:30px;background:white}
    input${THUMB}{appearance:none;width:20px;height:30px}
  `);
  const loaded = new Promise<void>((resolve, reject) => {
    link.onload = () => resolve();
    link.onerror = () => reject(new Error('Could not load the test stylesheet'));
  });
  document.head.append(link);
  cleanups.push(() => link.remove());
  await loaded;
  const host = trial('', ['declaration', 'condition', 'selector'].map((name) =>
    `<input class="${name}" type="range" value="0">`,
  ).join(''));
  const picture = await pictureOf(host);
  expect([15, 45, 75].map((y) => picture.at(host, 10, y))).toEqual([LIME, LIME, LIME]);
});
