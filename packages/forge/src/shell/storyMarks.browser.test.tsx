import './shell.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { captureHost, storyBox } from '@weasel-js/forge/testing/shell';
import { TrialHost } from '@weasel-js/forge/shell';
import { pictureOf } from './capturePicture.fixture';

afterEach(cleanup);

// jsdom has no layout, so whether the content box and the scroll offset are the scroller's own is only answerable here.
test("a story host's box follows its scroller through the content, and a capture holds all of it", async () => {
  const hostRef: { current: HTMLElement | null } = { current: null };
  const { findByTestId } = render(
    <div style={{ width: 400, height: 300 }}>
      <TrialHost layout="fullscreen" setup={{}} config={{}} hostRef={hostRef}>
        {() => <div data-testid="story" style={{ width: 400, height: 1200 }} />}
      </TrialHost>
    </div>,
  );
  await findByTestId('story');
  const host = hostRef.current as HTMLElement;
  const scroller = host.querySelector<HTMLElement>('.fg-story__scroll') as HTMLElement;
  expect(scroller.scrollHeight).toBe(1200);

  expect(storyBox(host).content.height).toBe(1200);
  expect(storyBox(host).shown).toMatchObject({ y: 0, height: 300 });
  scroller.scrollTop = 450;
  expect(storyBox(host).shown).toMatchObject({ y: 450, height: 300 });

  const svg = new DOMParser().parseFromString((await captureHost(host)).markup, 'image/svg+xml').documentElement;
  expect(svg.getAttribute('height')).toBe('1200');
});

const added: Element[] = [];
afterEach(() => {
  for (const el of added.splice(0)) el.remove();
});

/** A bare story host of `width × height` holding `html` in its scroller, and `beside` next to the scroller. */
function bareHost(html: string, opts: { width?: number; height?: number; dir?: 'rtl'; beside?: string; parent?: HTMLElement } = {}) {
  const host = document.createElement('div');
  host.className = 'fg-story';
  if (opts.dir) host.dir = opts.dir;
  host.style.width = `${opts.width ?? 400}px`;
  host.style.height = `${opts.height ?? 300}px`;
  host.innerHTML = `<div class="fg-story__scroll">${html}</div>${opts.beside ?? ''}`;
  const parent = opts.parent ?? document.body;
  parent.append(host);
  if (!opts.parent) added.push(host);
  return { host, scroller: host.querySelector<HTMLElement>('.fg-story__scroll')! };
}

function sheet(css: string): HTMLStyleElement {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  added.push(style);
  return style;
}

/** The capture laid out in this document, far below the host, so the copy's boxes can be measured. */
function rendered(markup: string): SVGSVGElement {
  const parsed = new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;
  const svg = document.importNode(parsed, true) as unknown as SVGSVGElement;
  svg.style.position = 'absolute';
  svg.style.left = '0px';
  svg.style.top = '3000px';
  document.body.append(svg);
  added.push(svg);
  return svg;
}

/** Where `el` sits in its host's content: its place on the host, plus the host's offset into the content. */
function liveInContent(el: Element, host: HTMLElement) {
  const { shown } = storyBox(host);
  const [r, h] = [el.getBoundingClientRect(), host.getBoundingClientRect()];
  return { x: Math.round(r.left - h.left + shown.x), y: Math.round(r.top - h.top + shown.y) };
}

/** Where `el` sits in the rendered picture. */
function inPicture(el: Element, svg: SVGSVGElement) {
  const [r, s] = [el.getBoundingClientRect(), svg.getBoundingClientRect()];
  return { x: Math.round(r.left - s.left), y: Math.round(r.top - s.top) };
}

test('a right-to-left host scrolled part way measures and pictures its content from the left edge', async () => {
  const { host, scroller } = bareHost(
    '<div style="width:1000px;height:100px;position:relative"><i class="dot" style="position:absolute;left:700px;top:10px;width:10px;height:10px"></i></div>',
    { dir: 'rtl' },
  );
  scroller.scrollLeft = -200;
  const dot = host.querySelector('.dot')!;
  expect(storyBox(host).content.width).toBe(1000);
  expect(liveInContent(dot, host)).toEqual({ x: 700, y: 10 });
  const svg = rendered((await captureHost(host)).markup);
  expect(inPicture(svg.querySelector('.dot')!, svg)).toEqual({ x: 700, y: 10 });
});

/** Whether this browser draws scrollbars that take room: headless Chromium hides them unless asked otherwise. */
const classicScrollbars = (() => {
  const probe = document.createElement('div');
  probe.style.cssText = 'width:100px;height:100px;overflow:scroll;position:absolute';
  document.body.append(probe);
  const taken = probe.offsetWidth - probe.clientWidth;
  probe.remove();
  return taken > 0;
})();

test.runIf(classicScrollbars)('a scroller with a classic scrollbar lays its copy out at the width it showed live', async () => {
  sheet('.fg-classic .fg-story__scroll::-webkit-scrollbar{width:15px;height:15px}.fg-classic .fg-story__scroll::-webkit-scrollbar-thumb{background:gray}');
  const { host, scroller } = bareHost(
    '<div style="height:1200px;display:flex;justify-content:center"><i class="dot" style="width:10px;height:10px"></i></div>',
  );
  host.classList.add('fg-classic');
  scroller.scrollTop = 450;
  expect(scroller.clientWidth).toBe(385);
  const dot = host.querySelector('.dot')!;
  const live = liveInContent(dot, host);
  const svg = rendered((await captureHost(host)).markup);
  expect(inPicture(svg.querySelector('.dot')!, svg)).toEqual(live);
});

test('an overlay open over a scrolled story is pictured where it covered the content', async () => {
  const { host, scroller } = bareHost('<div style="height:1200px"></div>', {
    beside: '<div class="overlay" style="position:absolute;left:20px;top:30px;width:50px;height:50px"></div>',
  });
  scroller.scrollTop = 450;
  const overlay = host.querySelector('.overlay')!;
  expect(liveInContent(overlay, host)).toEqual({ x: 20, y: 480 });
  const svg = rendered((await captureHost(host)).markup);
  expect(inPicture(svg.querySelector('.overlay')!, svg)).toEqual({ x: 20, y: 480 });
});

const STUCK = '<div class="stuck" style="position:sticky;top:10px;height:20px"><i class="fixed-in" style="position:fixed;right:5px;top:5px;width:10px;height:10px"></i></div>';

test.each([0, 450])('boxes that stood still over a story scrolled by %i are pictured where they stood', async (top) => {
  const box = (name: string, style: string) => `<i class="${name}" style="width:30px;height:30px;${style}"></i>`;
  const { host, scroller } = bareHost(
    `<div style="height:700px">${box('fixed', 'position:fixed;right:20px;bottom:10px')}${box('cover', 'position:fixed;inset:0;width:auto;height:auto')}` +
      `${box('absolute', 'position:absolute;left:25%;top:40px')}${box('flowed', 'display:block')}</div>` +
      `<div style="display:flex;align-items:start"><div style="width:100px;height:900px"></div>${STUCK.replace('height:20px', 'height:20px;width:80px')}</div>` +
      '<div class="foot" style="position:sticky;bottom:0;height:15px"></div>',
  );
  host.style.contain = 'paint';
  scroller.scrollTop = top * 2;
  const names = ['.fixed', '.cover', '.absolute', '.flowed', '.stuck', '.fixed-in', '.foot'];
  const live = names.map((name) => {
    const el = host.querySelector<HTMLElement>(name)!;
    return { name, ...liveInContent(el, host), width: el.offsetWidth, height: el.offsetHeight };
  });
  const svg = rendered((await captureHost(host)).markup);
  const pictured = names.map((name) => {
    const el = svg.querySelector<HTMLElement>(name)!;
    return { name, ...inPicture(el, svg), width: el.offsetWidth, height: el.offsetHeight };
  });
  expect(pictured).toEqual(live);
});

test('a dialog open in a scrolled story is pictured over the content after it', async () => {
  const { host, scroller } = bareHost(
    '<div style="height:200px"><div class="over" style="position:fixed;left:0;top:0;width:100px;height:100px;background:red;z-index:9"></div></div>' +
      '<div style="height:900px;background:blue"></div>',
  );
  host.style.contain = 'paint';
  scroller.scrollTop = 250;
  expect((await pictureOf(host)).at(host.querySelector('.over')!, 50, 50)).toBe('255,0,0');
});

test('an element scrolled inside the story is pictured at its scrolled place', async () => {
  const { host } = bareHost(
    '<div class="list" style="height:100px;overflow:auto"><div style="height:500px;padding-top:300px"><i class="dot" style="display:block;width:10px;height:10px"></i></div></div>',
  );
  host.querySelector<HTMLElement>('.list')!.scrollTop = 250;
  const dot = host.querySelector('.dot')!;
  const live = liveInContent(dot, host);
  expect(live.y).toBe(50);
  const svg = rendered((await captureHost(host)).markup);
  expect(inPicture(svg.querySelector('.dot')!, svg)).toEqual(live);
});

test("a story pictured under the lab's root keeps the font, line height and box sizing it inherits, and no stray custom property", async () => {
  sheet(
    '.fg-lab{font-family:monospace;font-size:13px;line-height:1.4}.fg-lab *,.fg-lab *::before,.fg-lab *::after{box-sizing:border-box}' +
      '.card{--pad-bg:red}.other{background:var(--pad-bg, blue)}',
  );
  const lab = document.createElement('div');
  lab.className = 'fg-lab';
  document.body.append(lab);
  added.push(lab);
  const { host } = bareHost('<div class="padded" style="width:200px;padding:20px">text</div><div class="card">c</div><div class="other">o</div>', { parent: lab });
  const padded = host.querySelector<HTMLElement>('.padded')!;
  expect(padded.offsetWidth).toBe(200);
  const svg = rendered((await captureHost(host)).markup);
  const copy = svg.querySelector<HTMLElement>('.padded')!;
  expect(copy.getBoundingClientRect().width).toBe(200);
  expect(getComputedStyle(copy).fontFamily).toBe(getComputedStyle(padded).fontFamily);
  expect(getComputedStyle(copy).lineHeight).toBe(getComputedStyle(padded).lineHeight);
  expect(getComputedStyle(svg.querySelector('.other')!).backgroundColor).toBe('rgb(0, 0, 255)');
});

test('a capture shows each element as the live document styles it, whatever its sheets and imports ask of the window', async () => {
  const css = (rule: string) => `url("data:text/css,${encodeURIComponent(rule)}")`;
  sheet('.print{color:red}').media = 'print';
  sheet('@media (min-width: 1px){.wide{color:rgb(1, 2, 3)}}@media (min-width: 100000px){.huge{color:red}}');
  const imports = sheet(
    `@import ${css('.imported{color:rgb(4, 5, 6)}')} supports(display: grid);` +
      `@import ${css('.imported-print{color:red}')} print;` +
      `@import ${css('.layered{color:rgb(7, 8, 9)}')} layer(fg-test);`,
  );
  await new Promise((resolve) => imports.addEventListener('load', resolve, { once: true }));
  const names = ['print', 'wide', 'huge', 'imported', 'imported-print', 'layered', 'own', 'own-narrow', 'off'];
  const { host } = bareHost(
    '<style>@media (max-width: 1px){.own-narrow{color:red}}.own{color:rgb(1, 1, 1)}</style><style class="off-sheet">.off{color:red}</style>' +
      names.map((name) => `<p class="${name}">x</p>`).join(''),
  );
  host.querySelector<HTMLStyleElement>('.off-sheet')!.sheet!.disabled = true;
  const colorsIn = (root: ParentNode) => names.map((name) => getComputedStyle(root.querySelector(`.${name}`)!).color);
  const live = colorsIn(host);
  expect(live.filter((color) => color !== 'rgb(0, 0, 0)')).toHaveLength(4);
  const { markup } = await captureHost(host);
  for (const el of added.splice(0)) el.remove();
  expect(colorsIn(rendered(markup))).toEqual(live);
});
