import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { placedPagesOf, worldPoseOf, type Scene } from '@weasel-js/core';
import { isSolidPaint } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/routing';
import { pixelAt, readCanvas } from '@weasel-js/core/testing/canvasPixels';
import { diagramEdgeOf, diagramNodeOf, portsOf } from '@weasel-js/diagram';
import { Stoat } from './Stoat';
import { EDGE_STROKE } from './diagram';
import { ID, createFirstScene, createStoatScene } from './document';

type At = { x: number; y: number };

/** The preferences a mounted Stoat writes: the theme's two and the shell's. */
const LEAVES = ['appearance.mode', 'appearance.density', 'shell.toolbars', 'shell.tab'];
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** The frame saves 300 ms after the last change, so a poll on what it stored is given longer than the default: a
 *  loaded CI runner has taken over 4 s. */
const SOON = { timeout: 15_000 };
/** A connector's gray, as the step draws it. */
const EDGE = isSolidPaint(EDGE_STROKE.paint) ? EDGE_STROKE.paint.color : '';
/** How far a pixel's channels may be from the connector's and still count as its: a slanted or ending line's edge
 *  pixels are blends. */
const NEAR = 24;

/** Every test shares the page's `localStorage`, so the records Stoat writes are removed around each one: its
 *  preferences, and the session, which is the scene, its undo stack, and any entry set aside as unreadable. */
function forgetRecords() {
  for (const path of LEAVES) localStorage.removeItem(`stoat.prefs.${path}`);
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.session.')) localStorage.removeItem(key);
}

beforeAll(async () => {
  await page.viewport(1200, 900);
});
beforeEach(forgetRecords);
afterEach(async () => {
  cleanup();
  // An unmounting Stoat saves its session at once, and a closing store writes what it still holds, so the records
  // are removed after both have.
  await pause(50);
  forgetRecords();
});

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Whether any pixel within `reach` CSS pixels of a point is the connector's gray, give or take `NEAR`. */
function edgeNear(canvas: HTMLCanvasElement, at: At, reach = 4): boolean {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const side = Math.round(2 * reach * dpr) + 1;
  const bytes = readCanvas(canvas, Math.round((at.x - reach) * dpr), Math.round((at.y - reach) * dpr), side, side);
  const gray = [1, 3, 5].map((i) => Number.parseInt(EDGE.slice(i, i + 2), 16));
  for (let i = 0; i < bytes.length; i += 4) {
    if (gray.every((c, k) => Math.abs((bytes[i + k] ?? 0) - c) <= NEAR)) return true;
  }
  return false;
}

/** Where a box's port is in the world, read from a scene's document poses: `e` is the middle of its right edge, `w`
 *  of its left. */
function portAt<TData, TLayer extends string>(scene: Scene<TData, TLayer>, id: NodeId, port: string): At {
  return portsOf(scene.get(id)!, worldPoseOf(scene, id)!).find((p) => p.id === port)!.point;
}

/** The connectors the session holds, each as the two boxes it runs between, from and to. */
function storedEdges() {
  return [...createStoatScene().nodes.values()].flatMap((node) => (diagramEdgeOf(node) ? [node.dependsOn] : []));
}

/** The poses the session holds for some boxes. */
function storedPoses(ids: readonly NodeId[]) {
  const scene = createStoatScene();
  return ids.map((id) => scene.get(id)?.pose);
}

/** Stoat at 100%, where a world unit is a CSS pixel and the world's origin is the canvas's corner, with ways to run
 *  a menu row, drag on the canvas, and read the history and the canvas's pixels. */
function atHome() {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  canvas.scrollIntoView({ block: 'center' });
  const toolbar = (name: string) => within(view.getByRole('toolbar', { name }));
  fireEvent.click(toolbar('View').getByRole('button', { name: '100%' }));
  const bar = within(view.getByRole('menubar', { name: 'Menu bar' }));
  /** Clicks a row of a title's menu, and waits for the menu to close. */
  const choose = async (title: string, row: RegExp) => {
    fireEvent.pointerDown(bar.getByRole('menuitem', { name: title }));
    fireEvent.click(within(await view.findByRole('menu')).getByRole('menuitem', { name: row }));
    await expect.poll(() => view.queryByRole('menu')).toBeNull();
  };
  const rect = canvas.getBoundingClientRect();
  const pointer = (type: string, at: At) => canvas.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
  }));
  /** Presses at `from`, moves in steps to `to`, and lets go. */
  const drag = (from: At, to: At) => {
    pointer('pointerdown', from);
    for (let i = 1; i <= 10; i++) {
      pointer('pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
    }
    pointer('pointerup', to);
  };
  // The history is the sidebar's last panel, under the tabs. Its first row is the start of history.
  const history = () => within(view.getByRole('listbox', { name: 'History', hidden: true }));
  const entries = () => history().queryAllByRole('option', { hidden: true }).map((option) => option.textContent);
  const color = (at: At) => colorAt(canvas, at);
  const near = (at: At) => edgeNear(canvas, at);
  return { view, toolbar, choose, drag, entries, color, near };
}

it('opens with connectors whose ends follow their boxes, and refuses a second between the same two', async () => {
  const { toolbar, choose, drag, entries, color, near } = atHome();
  const first = createFirstScene();
  const from = portAt(first, ID.start, 'e');
  const to = portAt(first, ID.work, 'w');
  // The opening connector from Start to Work runs between two ports at one height, so its middle is all line.
  const middle = { x: (from.x + to.x) / 2, y: from.y };
  await expect.poll(() => color(middle)).toBe(EDGE);

  // A second connector between the same two boxes is refused: the release lands nothing.
  drag(from, to);
  await pause(100);
  expect(entries()).toEqual(['Earliest retained state']);

  // Move group writes only the group's pose. Work moves with it, and the connector's end goes to Work's west port
  // where it is now, rerouted by the same edit.
  await choose('Arrange', /^Move group/);
  await expect.poll(() => entries().length).toBe(2);
  await expect.poll(() => storedPoses([ID.group])[0], SOON).not.toEqual(first.get(ID.group)!.pose);
  const end = portAt(createStoatScene(), ID.work, 'w');
  expect(end.y).toBeGreaterThan(to.y);
  // Just short of the port, clear of the port's own mark: the connector's last run, or its arrowhead.
  const ending = { x: end.x - 9, y: end.y };
  await expect.poll(() => near(ending)).toBe(true);

  // Undo puts the group back, and the connector with it: level again, and gone from where its end just was.
  fireEvent.click(toolbar('History').getByRole('button', { name: 'Undo' }));
  await expect.poll(() => near(ending)).toBe(false);
  expect(color(middle)).toBe(EDGE);
});

it('draws a connector from a port to another box\'s port, as one entry', async () => {
  const { drag, entries } = atHome();
  const first = createFirstScene();
  // Start and Done are not joined yet: the flow reaches Done through Work.
  drag(portAt(first, ID.start, 's'), portAt(first, ID.done, 's'));
  await expect.poll(entries).toEqual(['Earliest retained state', 'Connect']);
  await expect.poll(storedEdges, SOON).toContainEqual([ID.start, ID.done]);
  expect(storedEdges()).toHaveLength(3);
});

it('lays out the page in view as one entry, on the page and clear of the lane, and one Undo puts it back', async () => {
  const { toolbar, choose, entries } = atHome();
  const first = createFirstScene();
  const boxes = [ID.start, ID.work, ID.done, ID.later];
  // Move group takes Work and Done 40 units down, out of line with Start.
  await choose('Arrange', /^Move group/);
  await expect.poll(() => entries().length).toBe(2);
  await expect.poll(() => storedPoses([ID.group])[0], SOON).not.toEqual(first.get(ID.group)!.pose);
  const before = storedPoses(boxes);

  await choose('Arrange', /^Auto layout/);
  await expect.poll(() => entries()[2]).toBe('Auto layout');
  await expect.poll(() => storedPoses(boxes), SOON).not.toEqual(before);
  // Every box the layout placed lies inside the first page, and none of them covers the lane.
  const scene = createStoatScene();
  const page = placedPagesOf(scene)[0]!;
  const lane = worldPoseOf(scene, ID.lane)!;
  for (const id of [ID.start, ID.work, ID.done]) {
    const box = worldPoseOf(scene, id)!;
    expect(box.x).toBeGreaterThanOrEqual(page.x);
    expect(box.y).toBeGreaterThanOrEqual(page.y);
    expect(box.x + box.width).toBeLessThanOrEqual(page.x + page.width);
    expect(box.y + box.height).toBeLessThanOrEqual(page.y + page.height);
    const apart = box.y + box.height <= lane.y || box.y >= lane.y + lane.height
      || box.x + box.width <= lane.x || box.x >= lane.x + lane.width;
    expect(apart).toBe(true);
  }
  // Later is on the second page, which is not in view, so the layout left it where it was.
  expect(storedPoses([ID.later])).toEqual([first.get(ID.later)!.pose]);

  fireEvent.click(toolbar('History').getByRole('button', { name: 'Undo' }));
  await expect.poll(() => storedPoses(boxes), SOON).toEqual(before);
});

it('lands a stencil as a participant of the diagram, with ports of its own', async () => {
  const { view, entries } = atHome();
  const participants = () => [...createStoatScene().nodes.values()].filter((node) => diagramNodeOf(node) !== null);
  // The opening boxes: Start, Work, Done, and Later.
  expect(participants()).toHaveLength(4);

  // A click on a stencil hands it to the canvas as content, which lands it in the middle of the view.
  const palette = within(view.getByRole('grid', { name: 'Stencils' }));
  fireEvent.click(palette.getByRole('gridcell', { name: 'Note' }));
  await expect.poll(entries).toEqual(['Earliest retained state', 'Draw box']);
  await expect.poll(() => participants().length, SOON).toBe(5);
  const [note] = participants().filter((node) => !Object.values(ID).some((id) => id === node.id));
  const scene = createStoatScene();
  expect(portsOf(note!, worldPoseOf(scene, note!.id)!).map((port) => port.id)).toEqual(['n', 'e', 's', 'w']);
});
