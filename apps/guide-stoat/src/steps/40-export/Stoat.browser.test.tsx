import '@weasel-js/theme/tokens.css';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { isPageStructure, placedPagesOf, worldPoseOf, type PlacedPage, type RectPose } from '@weasel-js/core';
import { isSolidPaint } from '@weasel-js/paint';
import { PAPER, createFirstScene } from './document';
import { PNG_SCALE, exportBoxes, registerStoatExports, type StoatFormat } from './exporting';
import { STOAT_FONT } from '../26-text/fonts';

type At = { x: number; y: number };
type StoatScene = ReturnType<typeof createFirstScene>;

/** The preferences a mounted Stoat writes: the theme's two and the shell's. */
const LEAVES = ['appearance.mode', 'appearance.density', 'shell.toolbars', 'shell.tab'];
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Every test shares the page's `localStorage`, so the records Stoat writes are removed around each one: its
 *  preferences, and the session, which is the scene, its undo stack, and any entry set aside as unreadable. */
function forgetRecords() {
  for (const path of LEAVES) localStorage.removeItem(`stoat.prefs.${path}`);
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.session.')) localStorage.removeItem(key);
}

let unregister: () => void = () => {};
beforeAll(async () => {
  await page.viewport(1200, 900);
  // What a mounted Stoat registers as it mounts. These tests write files with no app on the page.
  unregister = registerStoatExports();
});
afterAll(() => unregister());
beforeEach(forgetRecords);
afterEach(async () => {
  cleanup();
  // An unmounting Stoat saves its session at once, and a closing store writes what it still holds, so the records
  // are removed after both have.
  await pause(50);
  forgetRecords();
});

/** Stoat's first document written in `format`: its first page alone, or every page. Answers the scene, its pages, the
 *  file, and every warning the export raised. */
async function exportFirstDocument(format: StoatFormat, which: 'first page' | 'every page') {
  const scene = createFirstScene();
  const pages = placedPagesOf(scene);
  const warnings: string[] = [];
  const chosen = which === 'first page' ? pages.slice(0, 1) : pages;
  const file = await exportBoxes(scene, format, chosen, (message) => warnings.push(message));
  return { scene, pages, file, warnings };
}

const inside = (at: At, rect: PlacedPage) =>
  at.x >= rect.x && at.x <= rect.x + rect.width && at.y >= rect.y && at.y <= rect.y + rect.height;

/** Every box whose middle is on `on`: its pose in the world, and its fill when that is one color. */
function boxesOn(scene: StoatScene, on: PlacedPage): { pose: RectPose; fill: string | null }[] {
  const boxes: { pose: RectPose; fill: string | null }[] = [];
  for (const node of scene.nodes.values()) {
    const data = node.data;
    const pose = worldPoseOf(scene, node.id);
    if (data?.role !== 'box' || !pose) continue;
    if (!inside({ x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 }, on)) continue;
    const paint = data.fill.paint;
    boxes.push({ pose, fill: isSolidPaint(paint) ? paint.color.toLowerCase() : null });
  }
  return boxes;
}

/** A point of `on` nothing is drawn at: halfway from its top-left corner to the nearest left and top edges of what
 *  lies on it. */
function clearOf(scene: StoatScene, on: PlacedPage): At {
  let left = on.x + on.width;
  let top = on.y + on.height;
  for (const node of scene.nodes.values()) {
    const pose = worldPoseOf(scene, node.id);
    if (isPageStructure(node) || !pose || !inside({ x: pose.x, y: pose.y }, on)) continue;
    left = Math.min(left, pose.x);
    top = Math.min(top, pose.y);
  }
  return { x: (on.x + left) / 2, y: (on.y + top) / 2 };
}

it('writes a page as SVG, with an element in each box\'s fill, and the lane\'s title as text', async () => {
  const { scene, pages, file, warnings } = await exportFirstDocument('svg', 'first page');
  const first = pages[0]!;
  expect(file.name).toBe('stoat - Page 1.svg');
  const svg = new DOMParser().parseFromString(await file.blob.text(), 'image/svg+xml');
  expect(svg.querySelector('parsererror')).toBeNull();
  // The view box is the page's rect in the world.
  const viewBox = svg.documentElement.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
  expect(viewBox).toEqual([first.x, first.y, first.width, first.height]);
  // Each box drawn in one color has an element in that color, as many as there are such boxes.
  const fills = [...svg.querySelectorAll('[fill]')].map((element) => element.getAttribute('fill')!.toLowerCase());
  const boxes = boxesOn(scene, first);
  expect(boxes.some((box) => box.fill !== null)).toBe(true);
  for (const { fill } of boxes) {
    if (fill === null) continue;
    const same = boxes.filter((box) => box.fill === fill).length;
    expect(fills.filter((written) => written === fill).length).toBeGreaterThanOrEqual(same);
  }
  // The lane's title is a text command from Stoat's own painter, written as live text like a label.
  const titles = [...scene.nodes.values()].flatMap((node) => (node.data?.role === 'lane' ? [node.data.title] : []));
  expect(titles.length).toBeGreaterThan(0);
  const texts = [...svg.querySelectorAll('text')].map((element) => element.textContent);
  for (const title of titles) expect(texts).toContain(title);
  expect(warnings.filter((warning) => warning.includes('stoat:lane'))).toEqual([]);
});

it('writes a page as PNG at twice its size, a box in its fill and the paper where nothing is drawn', async () => {
  const { scene, pages, file } = await exportFirstDocument('png', 'first page');
  const first = pages[0]!;
  expect(file.name).toBe('stoat - Page 1.png');
  const image = await createImageBitmap(file.blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  expect([image.width, image.height]).toEqual([first.width * PNG_SCALE, first.height * PNG_SCALE]);
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0);
  image.close();
  /** The color the image holds at a world point, as `#rrggbb`. */
  const colorAt = (at: At) => {
    const x = Math.floor((at.x - first.x) * PNG_SCALE);
    const y = Math.floor((at.y - first.y) * PNG_SCALE);
    const [r, g, b] = context.getImageData(x, y, 1, 1).data;
    return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
  };
  // A quarter of the way down a box's middle: inside its stroke and its rounded corners, and above its label's line.
  const box = boxesOn(scene, first).find((each) => each.fill !== null)!;
  expect(colorAt({ x: box.pose.x + box.pose.width / 2, y: box.pose.y + box.pose.height / 4 })).toBe(box.fill);
  expect(colorAt(clearOf(scene, first))).toBe(PAPER);
});

it('writes every page as one PDF, a page each, and reports the labels drawn as an image', async () => {
  const { pages, file, warnings } = await exportFirstDocument('pdf', 'every page');
  expect(file.name).toBe('stoat.pdf');
  // The bytes outside a stream are text: the header, and a dictionary for each page.
  const text = new TextDecoder('latin1').decode(await file.blob.arrayBuffer());
  expect(text.startsWith('%PDF-')).toBe(true);
  expect(text.match(/\/Type \/Page(?=[\s/>])/g)?.length).toBe(pages.length);
  // The labels are set in a family the canvas tier draws, which has no font file to embed and no outlines, so the
  // renderer draws them and the file holds them as an image.
  expect(warnings.some((warning) => warning.includes(STOAT_FONT) && warning.includes('drawn as an image'))).toBe(true);
  expect(text).toContain('/Subtype /Image');
});
