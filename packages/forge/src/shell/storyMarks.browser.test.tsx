import './shell.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { captureHost, storyBox } from '@weasel-js/forge/testing/shell';
import { TrialHost } from '@weasel-js/forge/shell';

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

  const svg = new DOMParser().parseFromString(captureHost(host).markup, 'image/svg+xml').documentElement;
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

test('a right-to-left host scrolled part way measures and pictures its content from the left edge', () => {
  const { host, scroller } = bareHost(
    '<div style="width:1000px;height:100px;position:relative"><i class="dot" style="position:absolute;left:700px;top:10px;width:10px;height:10px"></i></div>',
    { dir: 'rtl' },
  );
  scroller.scrollLeft = -200;
  const dot = host.querySelector('.dot')!;
  expect(storyBox(host).content.width).toBe(1000);
  expect(liveInContent(dot, host)).toEqual({ x: 700, y: 10 });
  const svg = rendered(captureHost(host).markup);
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

test.runIf(classicScrollbars)('a scroller with a classic scrollbar lays its copy out at the width it showed live', () => {
  sheet('.fg-classic .fg-story__scroll::-webkit-scrollbar{width:15px;height:15px}.fg-classic .fg-story__scroll::-webkit-scrollbar-thumb{background:gray}');
  const { host, scroller } = bareHost(
    '<div style="height:1200px;display:flex;justify-content:center"><i class="dot" style="width:10px;height:10px"></i></div>',
  );
  host.classList.add('fg-classic');
  scroller.scrollTop = 450;
  expect(scroller.clientWidth).toBe(385);
  const dot = host.querySelector('.dot')!;
  const live = liveInContent(dot, host);
  const svg = rendered(captureHost(host).markup);
  expect(inPicture(svg.querySelector('.dot')!, svg)).toEqual(live);
});

test('an overlay open over a scrolled story is pictured where it covered the content', () => {
  const { host, scroller } = bareHost('<div style="height:1200px"></div>', {
    beside: '<div class="overlay" style="position:absolute;left:20px;top:30px;width:50px;height:50px"></div>',
  });
  scroller.scrollTop = 450;
  const overlay = host.querySelector('.overlay')!;
  expect(liveInContent(overlay, host)).toEqual({ x: 20, y: 480 });
  const svg = rendered(captureHost(host).markup);
  expect(inPicture(svg.querySelector('.overlay')!, svg)).toEqual({ x: 20, y: 480 });
});

test('an element scrolled inside the story is pictured at its scrolled place', () => {
  const { host } = bareHost(
    '<div class="list" style="height:100px;overflow:auto"><div style="height:500px;padding-top:300px"><i class="dot" style="display:block;width:10px;height:10px"></i></div></div>',
  );
  host.querySelector<HTMLElement>('.list')!.scrollTop = 250;
  const dot = host.querySelector('.dot')!;
  const live = liveInContent(dot, host);
  expect(live.y).toBe(50);
  const svg = rendered(captureHost(host).markup);
  expect(inPicture(svg.querySelector('.dot')!, svg)).toEqual(live);
});

test("a story pictured under the lab's root keeps the font, line height and box sizing it inherits, and no stray custom property", () => {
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
  const svg = rendered(captureHost(host).markup);
  const copy = svg.querySelector<HTMLElement>('.padded')!;
  expect(copy.getBoundingClientRect().width).toBe(200);
  expect(getComputedStyle(copy).fontFamily).toBe(getComputedStyle(padded).fontFamily);
  expect(getComputedStyle(copy).lineHeight).toBe(getComputedStyle(padded).lineHeight);
  expect(getComputedStyle(svg.querySelector('.other')!).backgroundColor).toBe('rgb(0, 0, 255)');
});

test('a capture keeps only the rules whose media hold in the live window, and follows imports', async () => {
  sheet('.fg-media-print{color:red}').media = 'print';
  sheet('.fg-media-never{color:red}').media = '(max-width: 1px)';
  sheet('@media (min-width: 1px){.fg-media-wide{color:rgb(1, 2, 3)}}@media (min-width: 100000px){.fg-media-huge{color:red}}');
  const imports = sheet(
    '@import url("data:text/css,.fg-imported{color:rgb(4,5,6)}");' +
      '@import url("data:text/css,.fg-imported-print{color:red}") print;' +
      '@import url("data:text/css,.fg-layered{color:rgb(7,8,9)}") layer(fg-test);',
  );
  // Added in this task, so its load, which waits for the imports, has not fired yet.
  await new Promise((resolve) => imports.addEventListener('load', resolve, { once: true }));
  const { host } = bareHost('<p>x</p>', { width: 200 });
  const markup = captureHost(host).markup;
  expect(markup).not.toContain('fg-media-print');
  expect(markup).not.toContain('fg-media-never');
  expect(markup).toContain('fg-media-wide');
  expect(markup).not.toContain('fg-media-huge');
  expect(markup).not.toContain('min-width: 1px');
  expect(markup).toContain('fg-imported');
  expect(markup).not.toContain('fg-imported-print');
  expect(markup).toMatch(/@layer fg-test\s*\{\s*\.fg-layered/);
  expect(markup).not.toContain('@import');
});

test('a capture applies only the rules the live document applies, for a sheet inside the story and one it imports', async () => {
  const css = (rule: string) => `url("data:text/css,${encodeURIComponent(rule)}")`;
  const { host } = bareHost(
    '<style class="own">@media (max-width: 1px){.own-narrow{color:red}}.own-plain{color:rgb(1, 2, 3)}</style>' +
      '<style class="off">.p{color:red}</style><p class="p own-narrow">narrow</p><p class="own-plain">plain</p>' +
      '<b class="on-grid">grid</b><b class="off-grid">no</b><b class="off-import">off</b>',
  );
  host.querySelector<HTMLStyleElement>('.off')!.sheet!.disabled = true;
  const imports = sheet(
    `@import ${css('.on-grid{color:rgb(4, 5, 6)}')} supports(display: grid);` +
      `@import ${css('.off-grid{color:red}')} supports(display: nonsense);` +
      `@import ${css('.off-import{color:red}')};`,
  );
  await new Promise((resolve) => imports.addEventListener('load', resolve, { once: true }));
  (Array.from(imports.sheet!.cssRules).at(-1) as CSSImportRule).styleSheet!.disabled = true;
  const { markup } = captureHost(host);
  expect(markup).not.toContain('@supports display');
  for (const el of added.splice(0)) el.remove();

  const svg = rendered(markup);
  const colorOf = (selector: string) => getComputedStyle(svg.querySelector(selector)!).color;
  expect(['.own-narrow', '.own-plain', '.on-grid', '.off-grid', '.off-import'].map(colorOf)).toEqual([
    'rgb(0, 0, 0)',
    'rgb(1, 2, 3)',
    'rgb(4, 5, 6)',
    'rgb(0, 0, 0)',
    'rgb(0, 0, 0)',
  ]);
  // The emptied elements stay for `:nth-child` and sibling rules.
  expect(Array.from(svg.querySelectorAll('.fg-story__scroll > style'), (style) => style.textContent)).toEqual(['', '']);
});
