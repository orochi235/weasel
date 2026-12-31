/**
 * Stateful property test of `usePages` against a model of a page list and its undo stack: adds, removes, moves,
 * renames, resizes, page steps, goes-to, undos, and redos, with the view the hook sends fed back to it. After every
 * step the scene's pages, the hook's placed pages, and the scene's undo depth are the model's; after going anywhere
 * the view is on the page it went to; a page the view was on keeps its place on screen through every move, resize,
 * remove, undo, and redo it survives; every edit that changes the pages is one undo entry, and one that changes nothing
 * is none.
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { act, cleanup, renderHook } from '@testing-library/react';
import {
  DEFAULT_MAX_ZOOM, DEFAULT_MIN_ZOOM, createScene, nextPageId, pagesOf, type Page, type RectPose, type Scene,
} from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { usePages, type DocPages } from './usePages';
import { runs, tally, timeoutFor } from './pbt.fixture';

const RUNS = 80;
const DIMS = { width: 1000, height: 1000 };
const FIRST = { width: 816, height: 1056 };

afterEach(cleanup);

type S = Scene<object, 'main', RectPose>;
/** `held` is the last page the view was on, kept with its `index` after it is deleted. */
interface Model { pages: Page[]; undo: Page[][]; redo: Page[][]; held: string | null; index: number; visited: string | null }
interface Real { scene: S; pages: () => DocPages; view: () => View; rerender: () => void }

const size = fc.oneof(
  { weight: 5, arbitrary: fc.record({ width: fc.integer({ min: 1, max: 2000 }), height: fc.integer({ min: 1, max: 2000 }) }) },
  fc.record({ width: fc.constantFrom(0, 0.5, 1e6), height: fc.constantFrom(0, 0.5, 1e6) }),
);
const name = fc.oneof(fc.constantFrom('', 'Cover', '__proto__', 'toString', 'constructor'), fc.string({ maxLength: 4 }));

const seen = tally();
const pick = (m: Model, n: number): Page | undefined => (m.pages.length ? m.pages[n % m.pages.length] : undefined);
const shape = (pages: readonly Page[]) => pages.map((p) => ({ id: p.id, width: p.width, height: p.height, ...(p.name !== undefined ? { name: p.name } : {}) }));

/** The index of the held page, or of the one that took a deleted one's place; -1 for a view never on a page. */
function heldAt(m: Model): number {
  if (m.held === null) return -1;
  const at = m.pages.findIndex((p) => p.id === m.held);
  return at < 0 ? Math.min(m.index, m.pages.length - 1) : at;
}

/** Runs `edit`, then checks the held page is where it was on screen, when the edit left it in the document. */
function keepsHeld(m: Model, r: Real, edit: () => void): void {
  const at = () => {
    const page = r.pages().placed.find((p) => p.id === m.held);
    const v = r.view();
    return page && { x: (page.x - v.x) * v.scale.x, y: (page.y - v.y) * v.scale.y, worldX: page.x };
  };
  const before = at();
  edit();
  r.rerender();
  const after = at();
  if (!before || !after) return;
  if (before.worldX !== after.worldX) seen.count('followed');
  expect(after.x).toBeCloseTo(before.x, 4);
  expect(after.y).toBeCloseTo(before.y, 4);
}

/** Record `next` as the model's pages, as one undo entry when it differs. */
function commit(m: Model, next: Page[]): void {
  if (JSON.stringify(shape(next)) === JSON.stringify(shape(m.pages))) return;
  m.undo.push(m.pages);
  m.redo = [];
  m.pages = next;
}

function check(m: Model, r: Real): void {
  r.rerender();
  expect(shape(pagesOf(r.scene)?.pages ?? [])).toEqual(shape(m.pages));
  expect(shape(r.pages().placed)).toEqual(shape(m.pages));
  expect([r.scene.historyIndex(), r.scene.canRedo()]).toEqual([m.undo.length, m.redo.length > 0]);
  if (!m.pages.some((page) => page.id === m.visited)) m.visited = null;
  const now = r.pages().current;
  if (m.visited === null && now !== null) m.held = now;
  const at = m.pages.findIndex((p) => p.id === m.held);
  if (at >= 0) m.index = at;
  if (m.held !== null && m.pages.length > 0) expect(r.pages().shown?.id).toBe(m.pages[heldAt(m)]!.id);
}

/** After going to `id`, the view is on it, when its fit fills at least half the workspace, so no other page can
 *  show more. A page held small by the zoom floor or ceiling, or a narrow one beside wider ones, may show less. */
function arrived(m: Model, r: Real, id: string | undefined): void {
  if (id === undefined) return;
  m.held = id;
  m.visited = id;
  const page = m.pages.find((p) => p.id === id)!;
  const fits = Math.min((DIMS.width - 48) / page.width, (DIMS.height - 48) / page.height);
  const s = Math.min(DEFAULT_MAX_ZOOM, Math.max(DEFAULT_MIN_ZOOM, fits));
  if (page.width * page.height * s * s < (DIMS.width * DIMS.height) / 2) return;
  seen.count('arrived');
  expect(r.pages().current).toBe(id);
}

const cmd = (label: string, ok: (m: Model) => boolean, run: (m: Model, r: Real) => void, ...args: unknown[]): fc.Command<Model, Real> => ({
  check: ok,
  run(m, r) { run(m, r); seen.count(label); check(m, r); },
  toString: () => `${label}(${args.map((a) => JSON.stringify(a)).join(', ')})`,
});

const commands = [
  fc.constant(cmd('add', () => true, (m, r) => {
    const at = heldAt(m);
    const like = m.pages[at] ?? m.pages[m.pages.length - 1];
    const id = nextPageId(m.pages);
    const next = [...m.pages];
    next.splice(at < 0 ? next.length : at + 1, 0, { id, ...(like ? { width: like.width, height: like.height } : FIRST) });
    act(() => r.pages().add());
    commit(m, next);
    r.rerender();
    arrived(m, r, id);
  })),
  fc.nat().map((n) => cmd('remove', (m) => m.pages.length > 0, (m, r) => {
    const page = pick(m, n)!;
    keepsHeld(m, r, () => act(() => r.pages().remove(page.id)));
    if (m.pages.length > 1) commit(m, m.pages.filter((p) => p !== page));
    else seen.count('kept the last page');
  })),
  fc.tuple(fc.nat(), fc.integer({ min: -2, max: 8 })).map(([n, index]) => cmd('move', (m) => m.pages.length > 0, (m, r) => {
    const page = pick(m, n)!;
    keepsHeld(m, r, () => act(() => r.pages().move(page.id, index)));
    const next = m.pages.filter((p) => p !== page);
    next.splice(Math.max(0, Math.min(index, next.length)), 0, page);
    commit(m, next);
  }, n, index)),
  fc.tuple(fc.nat(), name).map(([n, to]) => cmd('rename', (m) => m.pages.length > 0, (m, r) => {
    const page = pick(m, n)!;
    act(() => r.pages().rename(page.id, to));
    const { name: _old, ...rest } = page;
    commit(m, m.pages.map((p) => (p === page ? (to === '' ? rest : { ...rest, name: to }) : p)));
  }, n, to)),
  fc.tuple(fc.nat(), size).map(([n, to]) => cmd('resize', (m) => m.pages.length > 0, (m, r) => {
    const page = pick(m, n)!;
    keepsHeld(m, r, () => act(() => r.pages().resize(page.id, to)));
    commit(m, m.pages.map((p) => (p === page ? { ...p, ...to } : p)));
  }, n, to)),
  fc.nat().map((n) => cmd('goTo', (m) => m.pages.length > 0, (m, r) => {
    const page = pick(m, n)!;
    act(() => r.pages().goTo(page.id));
    r.rerender();
    arrived(m, r, page.id);
  })),
  fc.constantFrom<1 | -1>(1, -1).map((by) => cmd('step', () => true, (m, r) => {
    const at = heldAt(m);
    const to = at < 0 ? m.pages[0] : m.pages[at + by];
    act(() => r.pages().step(by));
    r.rerender();
    arrived(m, r, to?.id);
  }, by)),
  fc.constant(cmd('undo', () => true, (m, r) => {
    keepsHeld(m, r, () => act(() => { r.scene.undo(); }));
    const back = m.undo.pop();
    if (back) { m.redo.push(m.pages); m.pages = back; }
  })),
  fc.constant(cmd('redo', () => true, (m, r) => {
    keepsHeld(m, r, () => act(() => { r.scene.redo(); }));
    const fwd = m.redo.pop();
    if (fwd) { m.undo.push(m.pages); m.pages = fwd; }
  })),
];

function setup(): { model: Model; real: Real } {
  const scene: S = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let view: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const hook = renderHook(() => usePages(scene, view, DIMS, (v: View) => { view = v; }));
  return {
    model: { pages: [], undo: [], redo: [], held: null, index: 0, visited: null },
    real: { scene, pages: () => hook.result.current, view: () => view, rerender: () => hook.rerender() },
  };
}

describe('usePages', () => {
  it('holds a model page list and undo stack through any run of page edits, steps, undos, and redos', async () => {
    await fc.assert(fc.property(fc.commands(commands, { maxCommands: 40, size: 'large' }), (cmds) => {
      fc.modelRun(setup, cmds);
      cleanup();
    }), runs(RUNS));
    for (const what of ['add', 'remove', 'move', 'rename', 'resize', 'goTo', 'step', 'undo', 'redo']) seen.atLeast(what, RUNS);
    seen.atLeast('arrived', RUNS * 2);
    seen.atLeast('kept the last page', RUNS / 10);
    seen.atLeast('followed', RUNS);
  }, timeoutFor(RUNS, 600));
});
