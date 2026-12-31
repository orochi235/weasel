import { afterEach, expect, test } from 'vitest';
import { captureHost } from '@weasel-js/forge/testing/shell';
import interUrl from '../../../../assets/fonts/inter/inter.ttf?url';
import { type Picture, pictureOf, storyHost } from './capturePicture.fixture';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanups.splice(0)) fn();
});

function mounted(html: string): HTMLElement {
  const host = storyHost(html);
  cleanups.push(() => host.remove());
  return host;
}

/** A URL of a file, which an SVG drawn as an image does not load. */
function fileUrl(body: BlobPart, type: string): string {
  const url = URL.createObjectURL(new Blob([body], { type }));
  cleanups.push(() => URL.revokeObjectURL(url));
  return url;
}

const square = (color: string) => fileUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="${color}"/></svg>`, 'image/svg+xml');
const [RED, LIME, BLUE, WHITE] = ['255,0,0', '0,255,0', '0,0,255', '255,255,255'];

test("a picture holds the images a story's styles name, on elements, pseudo-elements, and parts of controls", async () => {
  const host = mounted(
    `<style>.p::before{content:"";display:block;width:20px;height:20px;background:url(${square('blue')})}` +
      `.r{appearance:none;display:block;margin:0;width:100px;height:20px}.r::-webkit-slider-thumb{appearance:none;width:20px;height:20px;background:url("${square('red')}")}</style>` +
      `<div style="width:20px;height:20px;background-image:url(${square('lime')})"></div><div class="p"></div><input class="r" type="range" value="0">` +
      `<div style="width:20px;height:20px;background:red;mask-image:url(${square('black')})"></div>`,
  );
  const picture = await pictureOf(host);
  expect([10, 30, 50, 70].map((y) => picture.at(host, 10, y))).toEqual([LIME, BLUE, RED, RED]);
});

test('a picture holds an image far below the fold that has not loaded, and leaves out one that cannot be read', async () => {
  const host = mounted(
    `<div style="height:8000px"></div><img loading="lazy" width="20" height="20" style="display:block" srcset="${square('lime')} 1x"><img src="/no-such-image.png" width="20" height="20" style="display:block">` +
      `<svg width="20" height="20" style="display:block"><image width="20" height="20" href="${square('red')}"></image></svg>`,
  );
  const [lazy] = host.querySelectorAll('img');
  const picture = await pictureOf(host);
  expect(picture.at(lazy!, 10, 10)).toBe(LIME);
  expect(picture.at(host.querySelector('svg')!, 10, 10)).toBe(RED);
});

test('a shape a story draws from another file is pictured, in the color it is used in', async () => {
  const file = fileUrl(
    '<svg xmlns="http://www.w3.org/2000/svg"><linearGradient id="g"><stop stop-color="blue"/></linearGradient>' +
      '<symbol id="dot" viewBox="0 0 20 20"><rect width="10" height="20" fill="currentColor"/><rect x="10" width="10" height="20" fill="url(#g)"/></symbol></svg>',
    'image/svg+xml',
  );
  const host = mounted(`<svg width="20" height="20" style="display:block;color:lime"><use href="${file}#dot"></use></svg><p id="g" style="margin:0;height:20px"></p>`);
  const picture = await pictureOf(host);
  expect([picture.at(host, 5, 10), picture.at(host, 15, 10), picture.at(host, 5, 30)]).toEqual([LIME, BLUE, WHITE]);
});

test("a picture's text is in the web font the story shows it in, and it holds no font the page has not loaded", async () => {
  const face = (family: string, src: string) => {
    const style = document.createElement('style');
    style.textContent = `@font-face{font-family:"${family}";src:url("${src}") format("truetype")}`;
    document.head.append(style);
    cleanups.push(() => style.remove());
  };
  const data = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    void fetch(interUrl).then(async (response) => reader.readAsDataURL(await response.blob()));
  });
  face('Fg By Url', interUrl);
  face('Fg By Data', data);
  face('Fg Unused', `${interUrl}?unused`);
  const host = mounted('<p style="margin:0;font-size:40px">Willing</p>');
  const text = host.querySelector('p')!;
  const drawn = async (family: string) => {
    text.style.fontFamily = `"${family}", monospace`;
    await document.fonts.load(`40px "${family}"`);
    const picture: Picture = await pictureOf(host);
    return Array.from({ length: 2000 }, (_, i) => picture.at(host, (i % 100) * 2, Math.floor(i / 100) * 2 + 5)).join();
  };
  const [byUrl, byData, fallback] = [await drawn('Fg By Url'), await drawn('Fg By Data'), await drawn('Fg Missing')];
  expect(byUrl === byData).toBe(true);
  expect(byUrl === fallback).toBe(false);
  expect((await captureHost(host)).markup).not.toContain('Fg Unused');
});

test('a sprite styles its own shapes and embeds the images it names relative to its file', async () => {
  const sprite = new URL('/test-capture/sprites/sprite.svg', document.URL).href;
  const image = new URL('tile.svg', sprite).href;
  const rawFetch = globalThis.fetch;
  globalThis.fetch = async (input, options) => {
    if (input === sprite) return new Response(
      '<svg xmlns="http://www.w3.org/2000/svg"><style>#body{fill:lime}path{fill:url(#paint)}</style>' +
        '<linearGradient id="paint"><stop stop-color="blue"/></linearGradient>' +
        '<symbol id="tile" viewBox="0 0 30 10"><rect id="body" width="10" height="10"/>' +
        '<path d="M10 0H20V10H10Z"/><image x="20" width="10" height="10" href="tile.svg"/></symbol></svg>',
      { headers: { 'Content-Type': 'image/svg+xml' } },
    );
    if (input === image) return new Response(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>',
      { headers: { 'Content-Type': 'image/svg+xml' } },
    );
    return rawFetch(input, options);
  };
  cleanups.push(() => { globalThis.fetch = rawFetch; });
  const host = mounted(
    `<svg width="30" height="10" style="display:block"><use href="${sprite}#tile"></use></svg>` +
    '<svg width="30" height="10" style="display:block"><path d="M0 0H10V10H0Z" fill="lime"></path></svg>',
  );
  const picture = await pictureOf(host);
  expect([picture.at(host, 5, 5), picture.at(host, 15, 5), picture.at(host, 25, 5), picture.at(host, 5, 15)]).toEqual([
    LIME, BLUE, RED, LIME,
  ]);
});
