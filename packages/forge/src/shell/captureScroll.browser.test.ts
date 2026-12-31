import { afterEach, expect, test } from 'vitest';
import { captureHost } from '@weasel-js/forge/testing/shell';
import { heldStyle, localDisplacement } from './captureMeasure';
import { pictureOf, storyHost } from './capturePicture.fixture';

const added: Element[] = [];
afterEach(() => {
  for (const el of added.splice(0)) el.remove();
});

const ROWS = Array.from({ length: 8 }, (_, i) => `<div data-m="row${i}" style="height:30px">${i}</div>`).join('');
const scroller = (html: string, style = '') => `<div class="scroller" style="height:100px;overflow:auto;${style}">${html}</div>`;

/** Where each `data-m` box in `root` starts, from `from`'s corner. */
function places(root: ParentNode, from: Element, zoom = 1): Record<string, string> {
  const corner = from.getBoundingClientRect();
  return Object.fromEntries(
    Array.from(root.querySelectorAll<HTMLElement>('[data-m]'), (el) => {
      const box = el.getClientRects()[0]!;
      return [el.dataset.m!, `${Math.round((box.left - corner.left) / zoom)},${Math.round((box.top - corner.top) / zoom)}`];
    }),
  );
}

/** Where the boxes of `host`'s picture are, laid out in this document. */
async function pictured(host: HTMLElement): Promise<Record<string, string>> {
  const svg = document.importNode(new DOMParser().parseFromString((await captureHost(host)).markup, 'image/svg+xml').documentElement, true);
  svg.setAttribute('style', 'position:absolute;left:0;top:1000px');
  document.body.append(svg);
  added.push(svg);
  return places(svg, svg);
}

const STICKY = '<div data-m="head" style="position:sticky;top:5px;height:20px"><b data-m="in-head">h</b></div>';

test.each([
  ['a sticky header', scroller(STICKY + ROWS)],
  ['a sticky header in a wrapper', scroller(`<div>${STICKY}${ROWS}</div>`)],
  ['a sticky header a section pushes out', scroller(`<section>${STICKY}<p style="height:40px"></p></section>${ROWS}`)],
  ['a sticky header made so by an important rule', scroller(`<div>${STICKY.replace('sticky', 'sticky !important')}${ROWS}</div>`)],
  ['a sticky footer', scroller(`${ROWS}<div data-m="foot" style="position:sticky;bottom:0;height:20px"></div>`)],
  ["an inner scroller's own sticky header", scroller(`<div style="height:60px;overflow:auto">${STICKY}${ROWS}</div>${ROWS.replaceAll('row', 'outer')}`)],
  ['a fixed box in a row', scroller(`<div style="border:3px solid"><i data-m="fixed" style="position:fixed;left:40px;top:30px"><b data-m="in-fixed">f</b></i>${ROWS}</div>`)],
  ['a fixed box a row holds', scroller(`<div style="will-change:transform"><i data-m="fixed" style="position:fixed;top:90px">f</i>${ROWS}</div>`)],
  ['absolute boxes held outside, one of them turned', scroller(
    `<i data-m="direct" style="position:absolute;left:40px;top:30px">a</i><div style="margin:4px"><i data-m="deep" style="position:absolute;right:40px;top:50px;width:50%;transform:rotate(20deg)">b</i>${ROWS}</div>`,
  )],
  ['an absolute box the scroller holds', scroller(`<div><i data-m="held" style="position:absolute;right:40px;top:130px">a</i>${ROWS}</div>`, 'position:relative')],
  ['runs of a line', scroller(`<span data-m="run">one</span> two <a data-m="link" style="position:relative;left:5px;top:2px">three</a><b data-m="moved" style="translate:50px">four</b>${ROWS}`)],
  ['relative right and bottom offsets', scroller(`<span data-m="relative" style="position:relative;right:12px;bottom:7px">text</span>${ROWS}`)],
  ['flex items', scroller(ROWS.replaceAll('height:30px', 'flex:none;height:30px'), 'display:flex;flex-direction:column;gap:3px')],
  ['grid items', scroller(ROWS, 'display:grid;grid-template-columns:1fr 2fr;gap:3px;grid-auto-rows:40px')],
  ['a sticky header under a rotation', scroller(STICKY + ROWS, 'rotate:90deg')],
  ['a sticky header under a reflection', scroller(STICKY + ROWS, 'scale:1 -1')],
  ['a contents wrapper holding runs, boxes, and a header', scroller(
    `<div style="display:contents"><span data-m="run">one</span> two <u style="display:contents"><i data-m="deep">three</i></u>${STICKY}${ROWS}</div>`,
  )],
] as const)('%s in a scrolled box is pictured where it stands', async (_, html) => {
  const host = storyHost(html);
  added.push(host);
  host.querySelector('.scroller')!.scrollTop = 70;
  const markup = host.outerHTML;
  expect(await pictured(host)).toEqual(places(host, host));
  expect(host.outerHTML).toBe(markup);
});

test('a right-to-left box scrolled both ways is pictured where it stands', async () => {
  const host = storyHost(
    scroller(`<div style="width:900px"><div data-m="corner" style="position:sticky;right:0;top:0;width:50px;height:20px"></div>${ROWS}</div><span data-m="run" style="position:relative;left:4px;right:12px;bottom:7px">one</span>`, 'direction:rtl'),
  );
  added.push(host);
  Object.assign(host.querySelector('.scroller')!, { scrollTop: 70, scrollLeft: -120 });
  expect(await pictured(host)).toEqual(places(host, host));
});

test('a box scrolled inside another, on a zoomed stage, is pictured where it stands', async () => {
  const stage = document.createElement('div');
  stage.style.cssText = 'transform:scale(2);transform-origin:0 0';
  document.body.append(stage);
  added.push(stage);
  const host = storyHost(
    scroller(`<div class="inner" style="height:60px;overflow:auto"><div>${STICKY}<i data-m="fixed" style="position:absolute;left:40px;top:30px">f</i>${ROWS}</div></div>${ROWS.replaceAll('row', 'outer')}`),
  );
  stage.append(host);
  host.querySelector('.scroller')!.scrollTop = 40;
  host.querySelector('.inner')!.scrollTop = 35;
  expect(await pictured(host)).toEqual(places(host, host, 2));
});

test('what a scrolled box generates before and after its content moves with it', async () => {
  const css = '.scroller::before{content:"";display:block;height:80px;background:red}.w{display:contents}.w::after{content:"";display:inline-block;width:20px;height:20px;background:blue}';
  const html = `<style>${css}</style>${scroller('<div class="w"><p style="margin:0;height:20px;background:lime"></p></div><p style="height:300px"></p>', 'scrollbar-width:none')}`;
  const light = storyHost(html);
  const dark = storyHost('<x-scrolled></x-scrolled>');
  added.push(light, dark);
  const root = dark.querySelector('x-scrolled')!.attachShadow({ mode: 'open' });
  root.innerHTML = html;
  for (const [host, scope] of [[light, light], [dark, root]] as const) {
    const box = scope.querySelector('.scroller')!;
    box.scrollTop = 70;
    const picture = await pictureOf(host);
    expect([5, 20, 40].map((y) => picture.at(box, 5, y))).toEqual(['255,0,0', '0,255,0', '0,0,255']);
  }
});

test('scrolling preserves viewport-fixed generated boxes', async () => {
  const host = storyHost(`<style>.row::after{content:"";position:fixed;inset:40px auto auto 30px;width:20px;height:20px;background:lime}</style>
    ${scroller(`<div class="row">${ROWS}</div>`, 'width:100px')}`);
  added.push(host);
  host.querySelector('.scroller')!.scrollTop = 70;
  const picture = await pictureOf(host);
  const { left, top } = host.getBoundingClientRect();
  expect(picture.at(host, 35 - left, 45 - top)).toBe('0,255,0');
});

test('scrolling leaves an absolute badge outside the scroller clip', async () => {
  const host = storyHost(`<section style="position:relative">${scroller(
    `<div><i class="badge" style="position:absolute;left:120px;top:25px;width:20px;height:20px;background:blue"></i>${ROWS}</div>`,
    'width:100px',
  )}</section>`);
  added.push(host);
  host.querySelector('.scroller')!.scrollTop = 70;
  const picture = await pictureOf(host);
  expect(picture.at(host.querySelector('.badge')!, 10, 10)).toBe('0,0,255');
});

test('scrolling keeps overlapping descendants in their shared stacking context', async () => {
  const row = (color: string, z: number, top: number) =>
    `<div style="height:40px"><div style="position:relative;top:${top}px;z-index:${z};width:40px;height:30px;background:${color}"></div></div>`;
  const host = storyHost(scroller(row('lime', 2, 35) + row('red', 1, 0) + ROWS));
  added.push(host);
  const box = host.querySelector('.scroller')!;
  box.scrollTop = 20;
  expect((await pictureOf(host)).at(box, 10, 30)).toBe('0,255,0');
});

test('scrolling moves decorated whitespace between token spans', async () => {
  const host = storyHost(scroller(
    '<span>AAAAAA</span>      <span>BBBBBBBBBBBB</span>',
    'width:120px;scrollbar-width:none;white-space:pre;font:20px/30px monospace;text-decoration:underline red 2px',
  ));
  added.push(host);
  const box = host.querySelector('.scroller')!;
  const space = document.createRange();
  space.selectNode(box.childNodes[1]!);
  box.scrollLeft = 60;
  const x = Math.round(space.getBoundingClientRect().left - box.getBoundingClientRect().left + 5);
  const picture = await pictureOf(host);
  expect(Array.from({ length: 12 }, (_, i) => picture.at(box, x, 15 + i))).toContain('255,0,0');
});

test('a captured scrollbar thumb shows the scroll position', async () => {
  const host = storyHost(`<style>.scroller::-webkit-scrollbar{width:16px}
    .scroller::-webkit-scrollbar-track{background:blue}.scroller::-webkit-scrollbar-thumb{background:lime}</style>
    ${scroller(ROWS.repeat(2), 'width:100px;overflow-y:scroll')}`);
  added.push(host);
  const box = host.querySelector<HTMLElement>('.scroller')!;
  box.scrollTop = (box.scrollHeight - box.clientHeight) / 2;
  if (box.clientWidth === box.offsetWidth) {
    expect((await captureHost(host)).markup).not.toContain('<fg-scroll-track');
    return;
  }
  expect(box.offsetWidth - box.clientWidth).toBe(16);
  const picture = await pictureOf(host);
  expect([10, 50, 90].map((y) => picture.at(box, 92, y))).toEqual(['0,0,255', '0,255,0', '0,0,255']);
});

test.each([false, true])('generated sticky headers and footers stay in place in the main scroller (%s)', async (main) => {
  const css = '<style>.generated::before,.generated::after{content:"";display:block;position:sticky;height:20px}' +
    '.generated::before{top:0;background:red}.generated::after{bottom:0;background:blue}</style>';
  const host = storyHost(main ? css + ROWS : css + scroller(ROWS), 400, 100);
  added.push(host);
  const box = host.querySelector<HTMLElement>(main ? '.fg-story__scroll' : '.scroller')!;
  box.classList.add('generated');
  box.style.cssText = 'height:100px;overflow:auto;scrollbar-width:none';
  box.scrollTop = 70;
  const picture = await pictureOf(host);
  expect([10, 90].map((y) => picture.at(box, 5, y))).toEqual(['255,0,0', '0,0,255']);
});

test('a captured reverse-column panel paints the thumb and the corner where its bars meet', async () => {
  const host = storyHost(`<style>.scroller::-webkit-scrollbar{width:16px;height:16px}
    .scroller::-webkit-scrollbar-track{background:blue}.scroller::-webkit-scrollbar-thumb{background:lime}
    .scroller::-webkit-scrollbar-corner{background:red}</style>
    ${scroller('<div style="min-width:160px;min-height:240px"></div>', 'display:flex;flex-direction:column-reverse;width:100px;overflow:scroll')}`);
  added.push(host);
  const box = host.querySelector<HTMLElement>('.scroller')!;
  if (box.clientWidth === box.offsetWidth) return;
  const picture = await pictureOf(host);
  const x = box.clientWidth + 8;
  expect(picture.at(box, x, 5)).toBe('0,0,255');
  expect(picture.at(box, x, box.clientHeight - 5)).toBe('0,255,0');
  expect(picture.at(box, x, box.clientHeight + 8)).toBe('255,0,0');
});

test('an absolute box with its own zoom scrolls in its containing block’s units', async () => {
  const host = storyHost(scroller('<i data-m="badge" style="position:absolute;zoom:2;top:40px;left:8px">a</i>' + ROWS, 'position:relative'));
  added.push(host);
  host.querySelector('.scroller')!.scrollTop = 30;
  expect(await pictured(host)).toEqual(places(host, host));
});

test('a sticky box uses its scrollport through an outside-held absolute ancestor', async () => {
  const host = storyHost(`<section style="position:relative">${scroller(
    '<div style="position:absolute;top:0;height:300px"><i data-m="sticky" style="position:sticky;top:30px">sticky</i></div>' + ROWS,
  )}</section>`);
  added.push(host);
  host.querySelector('.scroller')!.scrollTop = 60;
  expect(await pictured(host)).toEqual(places(host, host));
});

test('a generated absolute box scrolls with the containing block that holds it', async () => {
  const css = '.scroller::before{content:"";position:absolute;top:80px;left:10px;width:20px;height:20px;background:lime}';
  const host = storyHost(`<style>${css}</style>${scroller(ROWS, 'position:relative;scrollbar-width:none')}`);
  added.push(host);
  const box = host.querySelector('.scroller')!;
  box.scrollTop = 40;
  const picture = await pictureOf(host);
  expect(picture.at(box, 15, 45)).toBe('0,255,0');
});

test('an inline SVG contributes its transform to displacement inside a foreign object', () => {
  const host = storyHost('<svg style="display:inline;scale:2"><foreignObject><div data-m="panel"></div></foreignObject></svg>');
  added.push(host);
  const panel = host.querySelector('[data-m]')!;
  expect(localDisplacement(panel, 24, 20)).toMatchObject({ x: 12, y: 10 });
});

test('a fractional anchor holds a positioned box at its exact inset', () => {
  const host = storyHost('<div data-anchor style="position:relative;width:100.5px;height:50.5px;border:1px solid;padding:3px"><i style="position:absolute;left:7px;top:9px;width:12px;height:14px"></i></div>');
  added.push(host);
  const anchor = host.querySelector('[data-anchor]')!;
  expect(heldStyle(anchor.firstElementChild!, anchor).inset).toBe('9px auto auto 7px');
});

test('a sticky generated image is measured at its intrinsic width', async () => {
  const image = new Image();
  image.src = 'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2250%22%20height=%2220%22%3E%3Crect%20width=%2250%22%20height=%2220%22%20fill=%22lime%22/%3E%3C/svg%3E';
  await image.decode();
  const host = storyHost(`<style>
    .image-line { width:220px;font-size:0 }
    .image-line::after { content:url("${image.src}");display:inline-block;position:sticky;right:0 }
  </style>${scroller('<div class="image-line"><span style="display:inline-block;width:160px"></span></div>', 'width:100px;scrollbar-width:none')}`);
  added.push(host);
  const box = host.querySelector('.scroller')!;
  box.scrollLeft = 40;
  const picture = await pictureOf(host);
  expect(picture.at(box, 75, 10)).toBe('0,255,0');
});

test.each([
  ['attr(data-label)', 'word word word word'],
  ['counter(caption, upper-roman)', 'VIII'],
])('a sticky %s label is measured as generated by the browser', async (content, text) => {
  const host = storyHost(`<style>
    .labels { counter-reset:caption 8 }
    .labels > .scroller > div { height:240px }
    .label, .labels > .scroller:first-child > div::after { display:block;position:sticky;bottom:0;width:45px;font:16px/20px monospace;background:lime }
    .labels > .scroller:first-child > div::after { content:${content} }
  </style><section class="labels">${scroller('<div data-label="word word word word"><div style="height:160px"></div></div>', 'width:100px;scrollbar-width:none')}
  ${scroller(`<div><div style="height:160px"></div><span class="label">${text}</span></div>`, 'width:100px;scrollbar-width:none')}</section>`);
  added.push(host);
  const [generated, ordinary] = Array.from(host.querySelectorAll('.scroller'));
  generated!.scrollTop = ordinary!.scrollTop = 35;
  const picture = await pictureOf(host);
  const y = ordinary!.querySelector('.label')!.getBoundingClientRect().top - ordinary!.getBoundingClientRect().top;
  expect(picture.at(generated!, 40, y + 6)).toBe('0,255,0');
});

test.each(['list-item', 'flow-root list-item'])('a scrolled %s retains its outside marker on the list item', async (display) => {
  const host = storyHost(`<ul><li style="display:${display};list-style-position:outside;height:100px;overflow:auto">${ROWS}</li></ul>`);
  added.push(host);
  host.querySelector('li')!.scrollTop = 30;
  const doc = new DOMParser().parseFromString((await captureHost(host)).markup, 'image/svg+xml');
  const copy = doc.querySelector('li')!;
  expect(copy.getAttribute('style')).toContain('list-item');
  const content = copy.querySelector('fg-scroll-content')!;
  expect(content.getAttribute('style')).toContain('display: flow-root');
  expect(content.getAttribute('style')).not.toContain('display: list-item');
});
