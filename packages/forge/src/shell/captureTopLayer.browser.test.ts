import { afterEach, expect, test } from 'vitest';
import { captureHost, trackTopLayer } from '@weasel-js/forge/testing/shell';
import { type Picture, pictureOf, storyHost } from './capturePicture.fixture';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanups.splice(0)) fn();
});

/** `html` under `css` in a story 400 × 200, and again in a shadow root in one. */
const lightAndShadow = [
  ['the document', (css: string, html: string) => {
    const host = storyHost(`<style>${css}</style>${html}`);
    cleanups.push(() => host.remove());
    return { host, scope: host as ParentNode };
  }],
  ['a shadow root', (css: string, html: string) => {
    const host = storyHost('<x-top></x-top>');
    cleanups.push(() => host.remove());
    const scope = host.querySelector('x-top')!.attachShadow({ mode: 'open' });
    scope.innerHTML = `<style>${css}</style>${html}`;
    return { host, scope: scope as ParentNode };
  }],
] as const;

const CSS =
  'dialog,[popover]{margin:0;padding:0;border:0;width:80px;height:40px;background:red;overflow:hidden}' +
  // The wrapper clips and fades what it holds, which the top layer escapes.
  '.wrap{overflow:hidden;height:20px;opacity:0.5}.floor{height:180px;background:white}';
const at = (host: HTMLElement, x: number, y: number) => {
  const { left, top } = host.getBoundingClientRect();
  return `left:${left + x}px;top:${top + y}px`;
};
const colors = (picture: Picture, host: HTMLElement, points: readonly (readonly [number, number])[]) => points.map(([x, y]) => picture.at(host, x, y));

test.each(lightAndShadow)('a modal in %s is pictured where it stands, over its backdrop, with the rules for it applied', async (_, mount) => {
  const { host, scope } = mount(
    `${CSS}dialog::backdrop{background:rgb(0, 0, 255)}dialog:modal{background:lime}dialog:modal + i{display:block;height:5px}.wrap b{color:lime}`,
    '<div class="wrap"><dialog><b>\u2588</b></dialog><i></i><p style="margin:0">text</p></div><div class="floor"></div>',
  );
  const dialog = scope.querySelector('dialog')!;
  dialog.style.cssText = at(host, 100, 60);
  dialog.showModal();
  const picture = await pictureOf(host);
  expect(colors(picture, host, [[10, 10], [95, 80], [150, 80], [185, 80], [105, 65], [395, 195]])).toEqual([
    '0,0,255', '0,0,255', '0,255,0', '0,0,255', '0,255,0', '0,0,255',
  ]);
});

test.each(lightAndShadow)('of two modals in %s, the one shown last is pictured on top, its backdrop over the other', async (_, mount) => {
  const { host, scope } = mount(
    `${CSS}.first::backdrop{background:white}.last{background:lime}.last::backdrop{background:rgba(0, 0, 255, 0.6)}`,
    '<dialog class="last"></dialog><dialog class="first"></dialog><div class="floor"></div>',
  );
  const [first, last] = ['.first', '.last'].map((name) => scope.querySelector<HTMLDialogElement>(name)!);
  first!.style.cssText = at(host, 100, 60);
  last!.style.cssText = at(host, 140, 80);
  first!.showModal();
  last!.showModal();
  const picture = await pictureOf(host);
  expect(colors(picture, host, [[150, 90], [110, 65]])).toEqual(['0,255,0', '102,0,153']);
});

test.each(lightAndShadow)('an open popover in %s is pictured over the story, and a closed one is not', async (_, mount) => {
  const { host, scope } = mount(
    `${CSS}[popover]:popover-open{display:flex;background:lime}`,
    '<div class="wrap"><div popover="manual"><b style="width:20px;background:red"></b></div><div popover="manual" class="shut"></div></div><div class="floor"></div>',
  );
  const popover = scope.querySelector<HTMLElement>('[popover]')!;
  popover.style.cssText = at(host, 100, 60);
  scope.querySelector<HTMLElement>('.shut')!.style.cssText = at(host, 200, 60);
  popover.showPopover();
  const picture = await pictureOf(host);
  expect(colors(picture, host, [[110, 80], [150, 80], [190, 80], [210, 80]])).toEqual(['255,0,0', '0,255,0', '255,255,255', '255,255,255']);
});

test('a popover opened over a modal is pictured over it, and one opened before it under it', async () => {
  cleanups.push(trackTopLayer(window));
  const { host, scope } = lightAndShadow[0][1](
    `${CSS}dialog{width:200px}dialog::backdrop{background:none}[popover]{background:lime}`,
    '<div popover="manual" class="over"></div><dialog></dialog><div popover="manual" class="under"></div><div class="floor"></div>',
  );
  const [over, under, dialog] = ['.over', '.under', 'dialog'].map((name) => scope.querySelector<HTMLElement>(name)!);
  dialog!.style.cssText = at(host, 100, 60);
  under!.style.cssText = at(host, 110, 60);
  over!.style.cssText = at(host, 210, 60);
  under!.showPopover();
  (dialog as HTMLDialogElement).showModal();
  over!.showPopover();
  const picture = await pictureOf(host);
  expect(colors(picture, host, [[150, 80], [250, 80]])).toEqual(['255,0,0', '0,255,0']);
});

test('a backdrop keeps its authored bounds within the visible story', async () => {
  const { host, scope } = lightAndShadow[0][1](
    `${CSS}dialog::backdrop{inset:0 auto 0 0;width:50vw;background:blue}`,
    '<dialog></dialog><div class="floor"></div>',
  );
  const midpoint = document.documentElement.clientWidth / 2;
  host.style.marginLeft = `${midpoint - 200}px`;
  const dialog = scope.querySelector('dialog')!;
  dialog.style.cssText = at(host, 100, 60);
  dialog.showModal();
  const split = midpoint - host.getBoundingClientRect().left;
  const picture = await pictureOf(host);
  expect(colors(picture, host, [[split - 10, 10], [split + 10, 10]])).toEqual(['0,0,255', '255,255,255']);
});

test.each([
  [false, 'auto'],
  [true, 'auto'],
  [false, 'none'],
])('overlapping popovers keep their opening order across a shadow boundary (mixed: %s, pointer events: %s)', async (mixed, pointerEvents) => {
  cleanups.push(trackTopLayer(window));
  const host = storyHost(`<style>${CSS}</style><x-popovers></x-popovers>${mixed ? '<div popover="manual"></div>' : ''}`);
  cleanups.push(() => host.remove());
  const root = host.querySelector('x-popovers')!.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${CSS}</style><div popover="manual"></div>${mixed ? '' : '<div popover="manual"></div>'}`;
  const last = root.querySelector<HTMLElement>('[popover]')!;
  const first = (mixed ? host : root).querySelectorAll<HTMLElement>('[popover]')[mixed ? 0 : 1]!;
  first.style.cssText = `${at(host, 100, 60)};pointer-events:${pointerEvents}`;
  last.style.cssText = `${at(host, 100, 60)};background:lime;pointer-events:${pointerEvents}`;
  first.showPopover();
  last.showPopover();
  expect((await pictureOf(host)).at(host, 120, 80)).toBe('0,255,0');
});

test.each(['rotate(90deg)', 'scaleX(-1)'])('a modal uses the story’s layout axes under %s', async (transform) => {
  const { host, scope } = lightAndShadow[0][1](`${CSS}dialog::backdrop{background:none}`, '<dialog></dialog><div class="floor"></div>');
  host.style.transform = transform;
  const { right, top } = host.getBoundingClientRect();
  const [x, y] = transform.startsWith('rotate') ? [right - 70, top + 120] : [right - 120, top + 70];
  const dialog = scope.querySelector('dialog')!;
  dialog.style.cssText = `left:${x - 40}px;top:${y - 20}px`;
  dialog.showModal();
  expect(colors(await pictureOf(host), host, [[120, 70], [50, 70]])).toEqual(['255,0,0', '255,255,255']);
});

test('a disjoint popover does not hide the order of a pair that overlaps', async () => {
  cleanups.push(trackTopLayer(window));
  const host = storyHost(`<style>${CSS}</style><x-popovers></x-popovers><div popover="manual"></div><div popover="manual"></div>`);
  host.style.cssText += ';position:fixed;top:0;left:0';
  cleanups.push(() => host.remove());
  const shadow = host.querySelector('x-popovers')!.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>${CSS}</style><div popover="manual" style="background:lime"></div>`;
  const last = shadow.querySelector<HTMLElement>('[popover]')!;
  const [disjoint, underneath] = [...host.querySelectorAll<HTMLElement>('[popover]')];
  disjoint!.style.cssText = at(host, 220, 60);
  underneath!.style.cssText = at(host, 100, 60);
  last.style.cssText += `;${at(host, 100, 60)}`;
  disjoint!.showPopover();
  underneath!.showPopover();
  last.showPopover();
  expect((await pictureOf(host)).at(host, 120, 80)).toBe('0,255,0');
});

test('controls keep custom properties against the ancestry they inherit from in the picture', async () => {
  const host = storyHost(
    '<style>input::-webkit-inner-spin-button{background:var(--spin)}</style>' +
    '<div style="--spin:lime"><div popover="manual"><input id="raised" type="number"></div></div>' +
    '<x-control style="--spin:red"><input id="slotted" type="number" style="--spin:red"></x-control>',
  );
  cleanups.push(() => host.remove());
  const root = host.querySelector('x-control')!.attachShadow({ mode: 'open' });
  root.innerHTML = '<slot style="--spin:blue"></slot>';
  host.querySelector<HTMLElement>('[popover]')!.showPopover();
  const { markup } = await captureHost(host);
  const picture = document.importNode(new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement, true);
  document.body.append(picture);
  cleanups.push(() => picture.remove());
  const spinOf = (id: string) => getComputedStyle(picture.querySelector(id)!).getPropertyValue('--spin').trim();
  expect(spinOf('#raised')).toBe('lime');
  expect(spinOf('#slotted')).toBe('red');
});

test('a backdrop gradient keeps its viewport-sized paint box', async () => {
  const host = storyHost(
    '<style>dialog::backdrop{background:linear-gradient(to right, red 50%, blue 50%)}</style><dialog></dialog>',
    200,
  );
  cleanups.push(() => host.remove());
  host.style.cssText += ';position:fixed;left:0;top:0';
  const dialog = host.querySelector('dialog')!;
  dialog.style.cssText = 'position:fixed;inset:100px auto auto 0';
  dialog.showModal();
  expect((await pictureOf(host)).at(host, 175, 10)).toBe('255,0,0');
});

test('a viewport-filling backdrop covers the visible story past the viewport', async () => {
  const viewportHeight = document.documentElement.clientHeight;
  const host = storyHost(
    '<style>dialog::backdrop{background:rgba(0, 0, 255, 0.6)}</style><dialog></dialog>',
    200,
    viewportHeight + 40,
  );
  cleanups.push(() => host.remove());
  host.style.cssText += ';position:fixed;left:0;top:0';
  const dialog = host.querySelector('dialog')!;
  dialog.style.cssText = 'position:fixed;inset:100px auto auto 0';
  dialog.showModal();
  const picture = await pictureOf(host);
  expect(colors(picture, host, [[10, 10], [10, viewportHeight + 20]])).toEqual(['102,102,255', '102,102,255']);
});
