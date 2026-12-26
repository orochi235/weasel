import { asNodeId, createPageRun, type Page, type RectPose, type Scene } from '@weasel-js/core';
import { createBlankScene } from './document';
import type { StoatData, StoatLayer } from './model';

/** The seed "Open large document" builds from. The same seed builds the same document, box for box. */
export const LARGE_SEED = 36;

/** How the large document is laid out, in world units: boxes in groups of 10 by 10, groups in pages of 10 by 5, and
 *  10 pages, which makes 50,000 boxes in 500 groups. */
export const LARGE = {
  box: { width: 36, height: 24 },
  /** From one box's corner to the next one's, across and down. */
  boxPitch: { x: 44, y: 32 },
  boxesAcross: 10, boxesDown: 10,
  /** From a group's edge to its first box. */
  groupPad: 8,
  groupPitch: { x: 480, y: 360 },
  groupsAcross: 10, groupsDown: 5,
  /** From a page's edge to its first group. */
  pageMargin: 24,
  pages: 10,
} as const;

/** One group's size, which holds its boxes and the pad around them. */
export const GROUP_SIZE = {
  width: 2 * LARGE.groupPad + (LARGE.boxesAcross - 1) * LARGE.boxPitch.x + LARGE.box.width,
  height: 2 * LARGE.groupPad + (LARGE.boxesDown - 1) * LARGE.boxPitch.y + LARGE.box.height,
};
/** One page's size: its groups and the margin around them. It fits the canvas at about 11%, at its full width. */
export const LARGE_PAGE_SIZE = {
  width: 2 * LARGE.pageMargin + (LARGE.groupsAcross - 1) * LARGE.groupPitch.x + GROUP_SIZE.width,
  height: 2 * LARGE.pageMargin + (LARGE.groupsDown - 1) * LARGE.groupPitch.y + GROUP_SIZE.height,
};
/** How far out the main canvas may zoom: 2%. A page this size fits the narrowest canvas the panels leave just above it. */
export const LEAST_ZOOM = 0.02;
const BOXES_PER_GROUP = LARGE.boxesAcross * LARGE.boxesDown;
const GROUPS_PER_PAGE = LARGE.groupsAcross * LARGE.groupsDown;

/** A group's panel: what it fills its box with under its boxes, and what it is drawn as while it is collapsed. */
export const GROUP_BACKGROUND = '#dde3ec';

/** The fill and stroke pairs a generated box is drawn in. */
const PAIRS = [
  { fill: '#9ecae1', stroke: '#3182bd' },
  { fill: '#a1d99b', stroke: '#31a354' },
  { fill: '#fdd0a2', stroke: '#e6550d' },
  { fill: '#bcbddc', stroke: '#756bb1' },
  { fill: '#fcbba1', stroke: '#cb181d' },
] as const;

/** A number from 0 up to 1 for each `n`, the same every time for the same seed: one step of mulberry32 from a state
 *  mixed from both. Any box's paint can be read without building the boxes before it. */
function randomAt(seed: number, n: number): number {
  let t = (Math.imul(seed, 0x9e3779b1) ^ Math.imul(n + 1, 0x85ebca6b)) + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Box `n`'s fill and stroke, for the document built from `seed`. Boxes are numbered page by page, a page's groups
 *  across then down, and a group's boxes the same. */
export function largeBoxPaint(seed: number, n: number): { fill: string; stroke: string } {
  return PAIRS[Math.floor(randomAt(seed, n) * PAIRS.length)]!;
}

/** Where group `k` sits on its page, in the page's frame. */
export function largeGroupPose(k: number): RectPose {
  return {
    x: LARGE.pageMargin + (k % LARGE.groupsAcross) * LARGE.groupPitch.x,
    y: LARGE.pageMargin + Math.floor(k / LARGE.groupsAcross) * LARGE.groupPitch.y,
    ...GROUP_SIZE,
  };
}

/** Where box `i` of a group sits, in the group's frame. */
export function largeBoxPose(i: number): RectPose {
  return {
    x: LARGE.groupPad + (i % LARGE.boxesAcross) * LARGE.boxPitch.x,
    y: LARGE.groupPad + Math.floor(i / LARGE.boxesAcross) * LARGE.boxPitch.y,
    ...LARGE.box,
  };
}

/** The id of box `i` in group `k` of page `page` (counted from 1) of the large document. */
export const largeBoxId = (page: number, k: number, i: number) => asNodeId(`b-${page}-${k}-${i}`);

/** Whether `id` is one `largeBoxId` gives: a box of the large document, which is drawn with no diagram trait. */
export const isLargeBoxId = (id: string): boolean => /^b-\d+-\d+-\d+$/.test(id);

/** The large document built from `seed`: pages of groups of boxes and nothing else, made in one edit outside history,
 *  as a new document is. Its boxes have no labels, which would double the nodes. */
export function createLargeScene(seed: number): Scene<StoatData, StoatLayer> {
  const scene = createBlankScene();
  const pages: Page[] = Array.from({ length: LARGE.pages }, (_, p) => ({ id: `page-${p + 1}`, ...LARGE_PAGE_SIZE }));
  scene.untracked(() => scene.batch('Large document', () => {
    createPageRun(scene, pages, { layer: 'boxes', pasteboard: true });
    for (let p = 0; p < LARGE.pages; p++) {
      for (let k = 0; k < GROUPS_PER_PAGE; k++) {
        const group = scene.add({
          id: asNodeId(`g-${p + 1}-${k}`), parent: asNodeId(pages[p]!.id), kind: 'group', layer: 'boxes',
          pose: largeGroupPose(k), data: { role: 'group', background: { paint: { color: GROUP_BACKGROUND } } },
        });
        for (let i = 0; i < BOXES_PER_GROUP; i++) {
          const { fill, stroke } = largeBoxPaint(seed, (p * GROUPS_PER_PAGE + k) * BOXES_PER_GROUP + i);
          scene.add({
            id: largeBoxId(p + 1, k, i), parent: group, kind: 'mark', layer: 'boxes', pose: largeBoxPose(i),
            data: { role: 'box', fill: { paint: { color: fill } }, stroke: { paint: { color: stroke }, width: 1 } },
          });
        }
      }
    }
  }));
  return scene;
}

/** Puts the large document in the scene's place. It is a load, as New is, so it clears the history. */
export function loadLargeDocument(scene: Scene<StoatData, StoatLayer>, seed = LARGE_SEED): void {
  scene.loadState(createLargeScene(seed).toJSON());
}

/** The most nodes a document may hold for Stoat to keep it in the session as it is edited. A box saves as about 200
 *  characters of JSON, and a site's `localStorage` holds a few million, so the large document cannot fit. */
export const SESSION_NODE_LIMIT = 5_000;
/** The most nodes the Boxes and Paint order tabs list. The kit's lists draw a row for every item. */
export const LIST_NODE_LIMIT = 2_000;
