import { afterEach, expect, test } from 'vitest';
import { captureHost } from '@weasel-js/forge/testing/shell';
import { trackVideoPosters } from './captureReplaced';
import { pictureOf, storyHost } from './capturePicture.fixture';

const added: HTMLElement[] = [];
afterEach(() => {
  for (const el of added.splice(0)) el.remove();
});
function hostOf(html: string): HTMLElement {
  const host = storyHost(html);
  added.push(host);
  return host;
}

const [RED, BLUE, GRAY] = ['255,0,0', '0,0,255', '221,221,221'];

/** A 60 × 30 bitmap, red over its left third and blue over the rest. */
function paint(canvas: HTMLCanvasElement): void {
  const context = canvas.getContext('2d')!;
  context.fillStyle = 'blue';
  context.fillRect(0, 0, 60, 30);
  context.fillStyle = 'red';
  context.fillRect(0, 0, 20, 30);
}

// Each point is measured from the corner of a 40 × 40 content box inside 5px of padding.
test.each([
  { style: 'box-shadow:inset 0 0 0 10px black', points: [[5, 2, RED], [30, 38, BLUE]] },
  { style: 'object-fit:contain', points: [[5, 5, GRAY], [5, 20, RED], [30, 20, BLUE], [30, 35, GRAY]] },
  { style: 'object-fit:cover', points: [[2, 2, RED], [12, 20, BLUE], [38, 38, BLUE]] },
  { style: 'object-fit:none', points: [[5, 2, GRAY], [5, 20, RED], [15, 20, BLUE], [38, 20, BLUE]] },
  { style: 'object-fit:none;object-position:left top', points: [[15, 2, RED], [38, 28, BLUE], [38, 32, GRAY]] },
  { style: 'object-fit:scale-down', points: [[5, 5, GRAY], [5, 20, RED], [30, 20, BLUE], [30, 35, GRAY]] },
  { style: 'object-fit:scale-down;width:80px', points: [[5, 20, GRAY], [15, 20, RED], [65, 20, BLUE], [75, 20, GRAY]] },
] as const)('a canvas is pictured by its object-fit: "$style"', async ({ style, points }) => {
  const host = hostOf(`<canvas width="60" height="30" style="width:40px;height:40px;padding:5px;background:rgb(221,221,221);${style}"></canvas>`);
  const canvas = host.querySelector('canvas')!;
  paint(canvas);
  const picture = await pictureOf(host);
  expect(points.map(([x, y]) => picture.at(canvas, x + 5, y + 5))).toEqual(points.map(([, , color]) => color));
});

/** 0.6 s of 64 × 32 video, red until 0.25 s and blue after. */
const VIDEO =
  'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwEAAAAAAATLEU2bdLlNu4tTq4QVSalmU6y' +
  'Bbk27i1OrhBZUrmtTrIGTTbuLU6uEH0O2dVOsgdRNu4xTq4QcU7trU6yCBLnsrgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAAAAAAVSalmoCrXsYMPQkBEiYREE0ZmTYCGQ2hyb21lV0GGQ2hyb21lFlSua7yuuteBAXPFh+ePE2nu8iuDgQFV7oEBhoVWX1ZQOOC' +
  'dsIFAuoEgU8CBAVWwkFWxgQFVuYECVbqBDVW7gQEfQ7Z1AQAAAAAAA9nngQCg56G6gQAAANACAJ0BKkAAIAAExwiFhYiZhIgaAgHYBBGLXU0jo' +
  'jAA/u+ax/4bVWVt//9QZ/5Bn/kGfqd4QHWhqKam7oEBpaFwAgCdASpAACAACocIhYWImYSIOAIABtB4/EaJgP7rrgCgy6GrgQBUABECABMQ9AA' +
  'YCdPKBNuUcAvnjUD+7kMeVAfh4fiAX/npn9bfx/4yAHWhmKaW7oEBpZGxAQAqEcAAGAAYWC/0AAiEAPuBAKDKoaqBAHwA8QEAExDAABgAG1f0D' +
  'AAgQcOA/vAb34bVWVt/9cB/84D/5wH8rAB1oZimlu6BAaWRsQEAKhG4ABgAGFgv9AAIhAD7gVSgy6GrgQCnAPEBABMQnAAYABtX9AwAIEHDgP7' +
  'xGjfugyzhpt/9wcf9g4/7Bx+6YHWhmKaW7oEBpZGxAQAqEaAAGAAYWC/0AAiEAPuBfKDQobCBANEAMQIAExCAABgM0Mw825RwIjlIAAD+9L7v+' +
  'N5vNa1v//Anf/Anf/Anf+A7+MB1oZimlu6BAaWRsQEAKhFkABgAGFgv9AAIhAD7gaegzqGugQD6APEBABMQcAAYABtX9AwAIEHDgP77VeP/8my' +
  '/8my/8my/5Nl9TA/Dw/DdAHWhmKaW7oEBpZGxAQAqEVAAGAAYWC/0AAiEAPuB0aDMoayBAU8A8QEAExBcABgAG1f0DAAgQcOA/vx2j//0cb/6O' +
  'N/9HG/9HG/XeLSUgHWhmKaW7oEBpZGxAQAqETQAGAAYWC/0AAiEAPuB+qDNoayBAXkA8QEAExBMABgAG1f0DAAgQcOA/v0Rx//6u2/9Xbf+rtv' +
  '+rtvzXxAtwHWhmKaW7oEBpZGxAQAqEOgUYABhYL/QACIQAPuCAU+gzqGtgQGkAPEBABMQPAAYABtX9AwAIEHDgP794Z3/+48v/uPL/7jy/9x5f' +
  '4hd7GFAdaGYppbugQGlkbEBACoRLAAYABhYL/QACIQA+4IBeaDOoa2BAc4A8QEAExA0ABgAG1f0DAAgQcOA/v4soP/956P/eej/3no/7z0fzfY' +
  '9mOB1oZimlu6BAaWRsQEAKhEYABgAGFgv9AAIhAD7ggGkoM+hroEB+ADxAQATECgAGAAbV/QMACBBw4D+/sDr//8uP//Lj//y4//5cf/1qZGPn' +
  '3B1oZimlu6BAaWRsQEAKhEEABgAGFgv9AAIhAD7ggHOoNWhtIECTQAxAgATECAAGAgA0yVG3SQI74KoAP7+/Ngf/9dE/+uif/XRP/ron/xZ0xb' +
  'IweN8A/B1oZimlu6BAaWRsQEAKhD0ABgAGFgv9AAIhAD7ggH4HFO7a427i7OBALeG94EB8YHU';

/** Resolves once a frame `change` brings about is on screen, which is later than `loadeddata` or `seeked`. */
const framed = (video: HTMLVideoElement, change: () => void) =>
  new Promise((resolve) => {
    video.requestVideoFrameCallback(resolve);
    change();
  });

/** Whether `color` is near enough the red or the blue the lossy video was made with. */
function nameOf(color: string): string {
  const [r, g, b] = color.split(',').map(Number) as [number, number, number];
  if (g > 60) return color;
  return r > 180 && b < 60 ? 'red' : b > 180 && r < 60 ? 'blue' : color;
}

test('a video is pictured at the frame it was paused on, in a box of its own size, with what follows it in place', async () => {
  const host = hostOf('<video style="box-shadow:inset 0 0 0 10px black"></video><i style="display:inline-block;width:20px;height:20px;background:blue"></i>');
  const video = host.querySelector('video')!;
  await framed(video, () => (video.src = VIDEO));
  expect(nameOf((await pictureOf(host)).at(video, 32, 16))).toBe('red');
  await framed(video, () => (video.currentTime = 0.5));
  const picture = await pictureOf(host);
  expect([[3, 3], [32, 16], [60, 28]].map(([x, y]) => nameOf(picture.at(video, x!, y!)))).toEqual(['blue', 'blue', 'blue']);
  expect(picture.at(host.querySelector('i')!, 10, 10)).toBe(BLUE);
});

test('a video still showing its poster is pictured by the poster, over its letterbox', async () => {
  const poster = document.createElement('canvas');
  poster.width = 60;
  poster.height = 30;
  paint(poster);
  const host = hostOf('<video controls style="width:60px;height:60px;background:rgb(221,221,221)"></video>');
  const video = host.querySelector('video')!;
  video.poster = poster.toDataURL();
  const shown = new Image();
  shown.src = video.poster;
  await shown.decode();
  const picture = await pictureOf(host);
  expect([picture.at(video, 10, 30), picture.at(video, 40, 30), picture.at(video, 30, 5)]).toEqual([RED, BLUE, GRAY]);
});

test('an image chosen from a set is pictured at the size its density gives it, with what follows it in place', async () => {
  const bitmap = document.createElement('canvas');
  bitmap.width = 60;
  bitmap.height = 30;
  paint(bitmap);
  const src = bitmap.toDataURL();
  for (const image of [`<img srcset="${src} 2x">`, `<picture><source srcset="${src} 60w" sizes="30px"><img></picture>`]) {
    const host = hostOf(`${image}<i style="display:inline-block;width:20px;height:20px;background:blue"></i>`);
    const img = host.querySelector('img')!;
    await img.decode();
    expect(img.width).toBe(30);
    const picture = await pictureOf(host);
    expect([picture.at(img, 5, 5), picture.at(img, 25, 13), picture.at(host.querySelector('i')!, 10, 10)]).toEqual([RED, BLUE, BLUE]);
  }
});

test('a video with a failed poster is pictured by its decoded frame', async () => {
  const host = hostOf('<video></video>');
  const video = host.querySelector('video')!;
  video.poster = 'data:image/png;base64,AA==';
  await framed(video, () => (video.src = VIDEO));
  expect(nameOf((await pictureOf(host)).at(video, 32, 16))).toBe('red');
});

test.each([false, true])('a paused video seek back to zero keeps the poster dismissed (shadow: %s)', async (shadow) => {
  const stop = trackVideoPosters(window);
  try {
    const poster = document.createElement('canvas');
    poster.width = 60;
    poster.height = 30;
    paint(poster);
    const host = hostOf(shadow ? '<div></div>' : '<video></video>');
    const scope = shadow ? host.querySelector('.fg-story__scroll > div')!.attachShadow({ mode: 'open' }) : host;
    if (shadow) scope.innerHTML = '<video></video>';
    const video = scope.querySelector('video')!;
    video.poster = poster.toDataURL();
    const loaded = new Promise((resolve) => video.addEventListener('loadeddata', resolve, { once: true }));
    video.src = VIDEO;
    await loaded;
    await framed(video, () => (video.currentTime = 0.5));
    await framed(video, () => (video.currentTime = 0));
    expect(video.played).toHaveLength(0);
    expect(nameOf((await pictureOf(host)).at(video, 32, 16))).toBe('red');
  } finally {
    stop();
  }
});

test('a transparent canvas pixel and an opaque black pixel have distinct alpha', async () => {
  const host = hostOf('<canvas width="20" height="20"></canvas>');
  host.style.background = 'transparent';
  const canvas = host.querySelector('canvas')!;
  canvas.getContext('2d')!.fillRect(0, 0, 10, 20);
  const picture = await pictureOf(host);
  expect([picture.rgbaAt(canvas, 5, 5), picture.rgbaAt(canvas, 15, 5)]).toEqual(['0,0,0,255', '0,0,0,0']);
});

test.each(['data', 'blob', 'lazy'])('a dense %s image keeps its original pixels and intrinsic size', async (kind) => {
  const bitmap = document.createElement('canvas');
  bitmap.width = 60;
  bitmap.height = 30;
  paint(bitmap);
  const src = kind === 'blob' ? URL.createObjectURL(await (await fetch(bitmap.toDataURL())).blob()) : bitmap.toDataURL();
  try {
    const lazy = kind === 'lazy' ? 'loading="lazy"' : '';
    const host = hostOf(`<img ${lazy} srcset="${src} 2x" style="width:50px;height:20px;object-fit:none;object-position:left top;background:lime">`);
    const img = host.querySelector('img')!;
    if (kind !== 'lazy') await img.decode();
    const markup = (await captureHost(host)).markup;
    const copy = new DOMParser().parseFromString(markup, 'image/svg+xml').querySelector('img')!;
    const candidate = copy.getAttribute('srcset')!;
    expect(candidate).toMatch(/^data:.* 2x$/);
    const full = new Image();
    full.src = candidate.slice(0, -3);
    await full.decode();
    expect([full.naturalWidth, full.naturalHeight]).toEqual([60, 30]);
    const picture = await pictureOf(host);
    expect([picture.at(img, 25, 10), picture.at(img, 35, 10)]).toEqual([BLUE, '0,255,0']);
  } finally {
    if (kind === 'blob') URL.revokeObjectURL(src);
  }
});
