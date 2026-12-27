import { afterEach, expect, test } from 'vitest';
import { pictureOf, storyHost } from './capturePicture.fixture';

const added: Element[] = [];
afterEach(() => {
  for (const el of added.splice(0)) el.remove();
});

const BOX = 'width:40px;height:20px;background:red';
const KEYFRAMES = '@keyframes slide{from{translate:0px}to{translate:200px}}@keyframes tint{from{background-color:red}to{background-color:blue}}';

function mounted(css: string, html: string): HTMLElement {
  const host = storyHost(`<style>${KEYFRAMES}${css}</style>${html}`);
  added.push(host);
  return host;
}

/** Seeks every animation in `host` to its middle, which none of its rules say. */
function halfway(host: HTMLElement): void {
  for (const animation of host.getAnimations({ subtree: true })) animation.currentTime = 5000;
}

const [RED, BLUE, WHITE] = ['255,0,0', '0,0,255', '255,255,255'];

test("an animation of an element's, and of its ::before's, is pictured part way, as it stands", async () => {
  const host = mounted(
    '.a{animation:slide 10s linear paused}' +
      `.b::before{content:"";display:block;${BOX};animation:slide 10s linear paused}`,
    `<div class="a" style="${BOX}"></div><div class="b"></div>`,
  );
  halfway(host);
  const picture = await pictureOf(host);
  expect([[10, 10], [110, 10], [10, 30], [110, 30]].map(([x, y]) => picture.at(host, x!, y!))).toEqual([WHITE, RED, WHITE, RED]);
});

test('an animation that filled, one that ended, one a script made, and a transition are each pictured as they stand', async () => {
  const host = mounted(
    '.filled{animation:tint 1s both}.ended{animation:slide 1s}.eased{transition:translate 10s linear}',
    ['filled', 'ended', 'scripted', 'eased'].map((name) => `<div class="${name}" style="${BOX}"></div>`).join(''),
  );
  const of = (name: string) => host.querySelector<HTMLElement>(`.${name}`)!;
  for (const name of ['filled', 'ended']) for (const animation of of(name).getAnimations()) animation.finish();
  const scripted = of('scripted').animate({ marginLeft: ['0px', '200px'] }, 1000);
  scripted.pause();
  scripted.currentTime = 500;
  expect(getComputedStyle(of('eased')).translate).toBe('none');
  of('eased').style.translate = '200px';
  const [easing] = of('eased').getAnimations();
  easing!.pause();
  easing!.currentTime = 5000;
  const markup = host.outerHTML;
  const picture = await pictureOf(host);
  expect(['filled', 'ended', 'scripted', 'eased'].map((_, i) => [picture.at(host, 10, i * 20 + 10), picture.at(host, 110, i * 20 + 10)])).toEqual([
    [BLUE, WHITE],
    [RED, WHITE],
    [WHITE, RED],
    [WHITE, RED],
  ]);
  expect(host.outerHTML).toBe(markup);
});

test('an animated row of a scrolled box is pictured at its frame and its scrolled place', async () => {
  const host = mounted(
    '.row{animation:slide 10s linear paused !important}',
    `<div class="scroller" style="height:60px;overflow:hidden"><p style="margin:0;height:50px"></p><div class="row" style="${BOX}"></div><p style="height:300px"></p></div>`,
  );
  halfway(host);
  host.querySelector('.scroller')!.scrollTop = 40;
  const picture = await pictureOf(host);
  expect([picture.at(host, 110, 20), picture.at(host, 10, 20), picture.at(host, 110, 45)]).toEqual([RED, WHITE, WHITE]);
});
