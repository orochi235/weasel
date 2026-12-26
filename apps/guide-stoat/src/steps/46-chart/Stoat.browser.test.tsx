import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { asNodeId, encodeSnapshot, pagesBounds, placedPagesOf } from '@weasel-js/core';
import { writeSession } from '@weasel-js/editor';
import { pixelAt, readCanvas } from '@weasel-js/core/testing/canvasPixels';
import { compileXyChart, plotMarkOf, plotRootOf, seriesColor, textMeasure, xyValueAt } from '@weasel-js/plot';
import { Stoat } from './Stoat';
import { CHART_THEME, FIRST_CHART, addChart, chartBoxFor } from './chart';
import { ID, PAPER, SESSION, createFirstScene, createStoatScene } from './document';

type At = { x: number; y: number };

/** The preferences a mounted Stoat writes: the theme's two and the shell's. */
const LEAVES = ['appearance.mode', 'appearance.density', 'shell.toolbars', 'shell.tab'];
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** The frame saves 300 ms after the last change, so a poll on what it stored is given longer than the default: a
 *  loaded CI runner has taken over 4 s. */
const SOON = { timeout: 15_000 };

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

/** Value `index` of the first series of the chart the session holds: the scene a reload would open, read back from
 *  `localStorage`. Undefined while it holds no chart. */
function storedValue(index: number): number | undefined {
  for (const node of createStoatScene().nodes.values()) {
    const chart = plotRootOf(node)?.data;
    if (chart?.kind === 'xychart') return chart.series[0]?.values[index];
  }
  return undefined;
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
  /** Pans the main canvas with the wheel, `deltaX` CSS pixels a notch, `notches` times, with a pause between notches
   *  as a real wheel leaves: fifty sent at once moved the view barely a page. */
  const pan = async (deltaX: number, notches: number) => {
    for (let i = 0; i < notches; i++) {
      canvas.dispatchEvent(new WheelEvent('wheel', {
        bubbles: true, cancelable: true, deltaX, deltaY: 0, deltaMode: 0, clientX: rect.left + 100, clientY: rect.top + 100,
      }));
      await pause(50);
    }
  };
  /** Whether any of `wanted`, as `#rrggbb`, is painted anywhere on the canvas. */
  const shows = (...wanted: string[]) => {
    const rgb = wanted.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
    const pixels = readCanvas(canvas, 0, 0, canvas.width, canvas.height);
    for (let i = 0; i < pixels.length; i += 4) {
      if (rgb.some(([r, g, b]) => pixels[i] === r && pixels[i + 1] === g && pixels[i + 2] === b)) return true;
    }
    return false;
  };
  return { toolbar, choose, drag, entries, color, pan, shows };
}

it('adds a chart as a group holding its spec, a mark for each part under it, each bar as tall as the scale says', () => {
  const scene = createFirstScene();
  const first = placedPagesOf(scene)[0]!;
  const id = addChart(scene, first)!;
  const root = scene.get(id)!;
  // The root is a group on the page, and its data holds the spec it was compiled from.
  expect(root.kind).toBe('group');
  expect(root.parent).toBe(first.id);
  expect(plotRootOf(root)?.data).toEqual(FIRST_CHART);
  const marks = scene.childrenOf(id).map((child) => scene.get(child)!);
  expect(marks.length).toBeGreaterThan(0);
  for (const mark of marks) expect(plotMarkOf(mark)).not.toBeNull();
  // A bar rises from zero to its value, both placed by the chart's value scale in a box the root's size.
  const { layout } = compileXyChart(FIRST_CHART, root.pose, CHART_THEME, textMeasure);
  const bars = marks.filter((mark) => plotMarkOf(mark)?.kind === 'bar');
  expect(bars).toHaveLength(FIRST_CHART.series[0]!.values.length);
  for (const bar of bars) {
    const value = Number(plotMarkOf(bar)!.datum!.value);
    expect(bar.pose.height).toBeCloseTo(Math.abs(layout.value.position(value) - layout.value.position(0)));
  }
  // The root and every mark came in as one entry, and one undo takes them all out.
  expect(scene.historyEntries().map((entry) => entry.label)).toEqual(['Add chart']);
  scene.undo();
  expect([id, ...marks.map((mark) => mark.id)].every((each) => scene.get(each) === undefined)).toBe(true);
});

it('drags a bar\'s top to the value the scale reads there, as one entry, drawn and kept, and Undo takes it back', async () => {
  const { toolbar, choose, drag, entries, color } = atHome();
  await choose('Edit', /^Add chart/);
  await expect.poll(entries).toEqual(['Earliest retained state', 'Add chart']);

  // The chart's root sits in the middle of the first page; its marks are placed in its frame by the value scale.
  const first = placedPagesOf(createFirstScene())[0]!;
  const box = chartBoxFor(first);
  const { layout } = compileXyChart(FIRST_CHART, box, CHART_THEME, textMeasure);
  const index = 0;
  const value = FIRST_CHART.series[0]!.values[index]!;
  /** Where the first bar's middle is drawn at a value: across, the middle of its band; along, the scale's place. */
  const barAt = (v: number): At => ({
    x: first.x + box.x + layout.slots[index]!, y: first.y + box.y + layout.value.position(v),
  });
  const bar = seriesColor(CHART_THEME, 0);
  await expect.poll(() => color(barAt(value / 2))).toBe(bar);

  // Two ticks up from its value: a drag of the bar's top there writes what the scale's inverse reads at that point.
  const target = value + 2 * layout.value.tickStep();
  const written = xyValueAt(layout.value, layout.value.position(target), FIRST_CHART.y);
  const between = barAt((value + target) / 2);
  expect(color(between)).not.toBe(bar);
  drag(barAt(value), barAt(target));
  await expect.poll(entries).toEqual(['Earliest retained state', 'Add chart', 'Edit value']);
  await expect.poll(() => storedValue(index), SOON).toBe(written);
  // The bar now reaches past the point between its old top and its new one, and stops at the new one.
  await expect.poll(() => color(between)).toBe(bar);
  const top = barAt(written);
  expect(color({ x: top.x, y: top.y - 3 })).not.toBe(bar);

  fireEvent.click(toolbar('History').getByRole('button', { name: 'Undo' }));
  await expect.poll(() => storedValue(index), SOON).toBe(value);
  await expect.poll(() => color(between)).not.toBe(bar);
});

it('pans the main canvas to a box far off the pages, and around the pages of a document with none off them', async () => {
  // The first page's Start box and the second's Later box.
  const content = ['#9ecae1', '#fcbba1'];
  const empty = atHome();
  // Far left, then far right: the pages stay in reach, Start at the left end and the second page's paper at the right.
  await empty.pan(-1000, 8);
  await expect.poll(() => empty.shows(content[0]!)).toBe(true);
  await empty.pan(1000, 8);
  await expect.poll(() => empty.shows(PAPER)).toBe(true);
  cleanup();
  await pause(50);
  forgetRecords();

  // A box on the pasteboard, far right of the pages, as the overview's tools can draw one.
  const saved = createFirstScene();
  const run = pagesBounds(placedPagesOf(saved))!;
  const far = '#ff00ff';
  saved.add({
    id: asNodeId('far'), kind: 'mark', layer: 'boxes', pose: { x: run.x + run.width + 3000, y: 80, width: 200, height: 80 },
    data: { role: 'box', fill: { paint: { color: far } }, stroke: { paint: { color: far }, width: 2 } },
  });
  expect(saved.get(ID.start)).toBeDefined();
  await writeSession([SESSION.sceneKey, encodeSnapshot(saved.toJSON())]);
  // The session Stoat opens holds the far box.
  expect(createStoatScene().get(asNodeId('far'))).toBeDefined();
  const { pan, shows } = atHome();
  await expect.poll(() => shows(content[0]!)).toBe(true);
  expect(shows(far)).toBe(false);
  await pan(1000, 8);
  // Past the pages, which a view held to them would never leave, and on to the box.
  await expect.poll(() => shows(...content), SOON).toBe(false);
  await expect.poll(() => shows(far), SOON).toBe(true);
});
