import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

// The browser's own download and file picker can't be driven from a test: Save hands its file here, and Open gets it back.
const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  downloadBlob: (blob: Blob) => { disk.file = blob; },
  pickFile: async () => (disk.file ? new File([disk.file], 'stoat.json') : null),
}));

afterEach(() => {
  cleanup();
  disk.file = null;
});

type At = { x: number; y: number };
type Box = At & { width: number; height: number };

/** The key the overlay's styling shortcuts hold: Cmd on Apple platforms, Ctrl elsewhere. */
const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta' : 'Control';

/** Start's fill. */
const START = '#9ecae1';
/** Start's pose on the first page, whose corner is the world origin: at 100% these are CSS pixels too. */
const START_POSE: Box = { x: 40, y: 40, width: 120, height: 80 };
/** Work's pose on the first page: its group's corner at (210, 30), plus its own corner at (10, 10). */
const WORK_POSE: Box = { x: 220, y: 40, width: 120, height: 80 };
/** Inside a box near its top-left corner, clear of its rounded corner, its label, and the grid's lines. */
const inside = (box: Box): At => ({ x: box.x + 13, y: box.y + 13 });
/** Inside a box, under its label's one centered line and to the right of it, clear of the handles on the box's
 *  edges. A double-click below the last line of a text puts the caret after its last character. */
const belowLabel = (box: Box): At => ({ x: box.x + box.width / 2 + 30, y: box.y + box.height - 18 });

/** One frame of the page. */
const frame = () => new Promise((done) => requestAnimationFrame(done));

/** What a label holds in a saved file. */
interface SavedLabel {
  text: string;
  runs?: { text: string; bold?: boolean }[];
}

/** The data of the node with this id in the file Save last wrote. */
async function savedLabel(id: string): Promise<SavedLabel | undefined> {
  const file = JSON.parse(await disk.file!.text()) as { scene: { nodes: { id: string; data?: SavedLabel }[] } };
  return file.scene.nodes.find((node) => node.id === id)?.data;
}

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Stoat at 100%, where a world unit is a CSS pixel on the first page, and ways to double-click on the canvas and to
 *  read the edit overlay, the history, and the list of boxes. */
async function atHome() {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name });
  fireEvent.click(button('100%'));
  await expect.poll(() => colorAt(canvas, inside(START_POSE))).toBe(START);
  const pointer = (type: string, at: At) => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
    }));
  };
  /** A press and release at one point. */
  const click = (at: At) => {
    pointer('pointerdown', at);
    pointer('pointerup', at);
  };
  /** Two clicks in one place, inside the dispatcher's double-click window. */
  const doubleClick = (at: At) => {
    click(at);
    click(at);
  };
  /** The edit overlay: the one editable element on the page, there while a label is open. */
  const editor = () => document.querySelector<HTMLElement>('[contenteditable="true"]');
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.getAllByRole('option').map((option) => option.textContent);
  const list = within(view.getByRole('listbox', { name: 'Boxes' }));
  /** The row of the "Boxes" list for the node with this name. A row's label is its node's name, then its page's. */
  const row = (name: string) =>
    list.queryAllByRole('option').find((option) => option.querySelector('.stoat-list-row')?.firstElementChild?.textContent === name);
  /** Whether the "Boxes" list has a row of this name. A box's row is named by its label's text in the document. */
  const named = (name: string) => row(name) !== undefined;
  /** Whether the row of the "Boxes" list with this name is selected. */
  const selected = (name: string) => row(name)?.getAttribute('aria-selected') === 'true';
  const status = view.getByRole('status', { name: 'File status' });
  return { button, doubleClick, editor, entries, named, selected, status };
}

it('opens a label on a double-click, and writes what is typed as one entry that undo takes back', async () => {
  const { button, doubleClick, editor, entries, named } = await atHome();
  // The first click selects Start, and the second makes the double-click that opens the label under it.
  doubleClick(belowLabel(START_POSE));
  await expect.poll(() => editor()?.textContent).toBe('Start');
  const before = entries();

  // The caret is after the last character. What is typed is a draft: the overlay holds it and the scene shows it
  // through an override, so the document the list reads still says Start, and the history has nothing new.
  await userEvent.keyboard('ed');
  expect(editor()?.textContent).toBe('Started');
  expect(named('Start')).toBe(true);
  expect(entries()).toEqual(before);

  // Enter commits: one write, one entry, and the overlay is gone.
  await userEvent.keyboard('{Enter}');
  await expect.poll(editor).toBeNull();
  await expect.poll(() => named('Started')).toBe(true);
  await expect.poll(entries).toEqual([...before, 'Edit text']);

  fireEvent.click(button('Undo'));
  await expect.poll(() => named('Start')).toBe(true);
  expect(named('Started')).toBe(false);
});

it('leaves the document alone when Escape ends the edit', async () => {
  const { doubleClick, editor, entries, named } = await atHome();
  doubleClick(belowLabel(START_POSE));
  await expect.poll(() => editor()?.textContent).toBe('Start');
  const before = entries();
  await userEvent.keyboard('ed{Escape}');
  await expect.poll(editor).toBeNull();
  expect(named('Start')).toBe(true);
  expect(entries()).toEqual(before);
});

it('enters a group on the first double-click, and opens the label of a box in it on the second', async () => {
  const { doubleClick, editor, entries, selected } = await atHome();
  // Work is in a group. A press on it selects the group, and a double-click there is the group's: it enters it.
  doubleClick(belowLabel(WORK_POSE));
  await expect.poll(() => selected('Group (Work, Done)')).toBe(true);
  await frame();
  await frame();
  expect(editor()).toBeNull();

  // Inside the group a press selects Work itself, and the double-click names no group, so the label opens.
  doubleClick(belowLabel(WORK_POSE));
  await expect.poll(() => editor()?.textContent).toBe('Work');
  expect(selected('Work')).toBe(true);
  const before = entries();
  await userEvent.keyboard('{Escape}');
  await expect.poll(editor).toBeNull();
  expect(entries()).toEqual(before);
});

it('keeps a bold range through the commit, a save, and a reopen', async () => {
  const { button, doubleClick, editor, entries, named, status } = await atHome();
  doubleClick(belowLabel(START_POSE));
  await expect.poll(() => editor()?.textContent).toBe('Start');
  const before = entries();

  // Mod+B at a caret arms bold for what is typed next, so the label ends in a bold run.
  await userEvent.keyboard(`{${MOD}>}b{/${MOD}}ed{Enter}`);
  await expect.poll(() => named('Started')).toBe(true);
  await expect.poll(entries).toEqual([...before, 'Edit text']);

  // The runs save with the node, spelling the same text as `text`.
  fireEvent.click(button('Save'));
  const saved = await savedLabel('start-label');
  expect(saved?.text).toBe('Started');
  expect(saved?.runs?.map((run) => [run.text, run.bold === true])).toEqual([['Start', false], ['ed', true]]);

  // Undone after saving: Open brings the edit back, runs and all, and a second save writes the same label.
  fireEvent.click(button('Undo'));
  await expect.poll(() => named('Start')).toBe(true);
  fireEvent.click(button('Open'));
  await expect.poll(() => status.textContent).toContain('Opened stoat.json');
  await expect.poll(() => named('Started')).toBe(true);
  fireEvent.click(button('Save'));
  expect(await savedLabel('start-label')).toEqual(saved);
});

it("hides a page's paper and caption with the page, leaves the view where it was, and undo brings them back", async () => {
  const { button } = await atHome();
  const canvas = document.querySelector<HTMLCanvasElement>('.stoat-stage canvas')!;
  const captions = () => [...document.querySelectorAll('.stoat-page-caption')].map((el) => el.textContent);
  // Page 1's paper, left of the backdrop and clear of the grid's lines.
  const paper = { x: 10, y: 150 };
  expect(captions()).toEqual(['Page 1', 'Page 2']);
  const sheet = colorAt(canvas, paper);
  expect(sheet).toBe('#ffffff');

  const page2At = document.querySelectorAll<HTMLElement>('.stoat-page-caption')[1]!.style.getPropertyValue('--at-x');

  fireEvent.click(screen.getByRole('checkbox', { name: 'Show page-1 (page)' }));
  await expect.poll(captions).toEqual(['Page 2']);
  await expect.poll(() => colorAt(canvas, paper)).not.toBe(sheet);
  // The view stays put, and Page 2's caption with it.
  expect(document.querySelector<HTMLElement>('.stoat-page-caption')!.style.getPropertyValue('--at-x')).toBe(page2At);
  fireEvent.click(button('Undo'));
  await expect.poll(captions).toEqual(['Page 1', 'Page 2']);
  await expect.poll(() => colorAt(canvas, paper)).toBe(sheet);
});

it("keeps a box's page in its row of the list beside a long label", async () => {
  const { doubleClick, editor, named } = await atHome();
  const long = 'Start is where every box in this sentence begins its long journey';
  doubleClick(belowLabel(START_POSE));
  await expect.poll(() => editor()?.textContent).toBe('Start');
  await userEvent.keyboard(`${long.slice('Start'.length)}{Enter}`);
  await expect.poll(() => named(long)).toBe(true);
  const name = [...document.querySelectorAll<HTMLElement>('.stoat-list-name')].find((el) => el.textContent === long)!;
  const page = name.parentElement!.querySelector<HTMLElement>('.stoat-list-page')!;
  // The option clips what overflows it, so the page is seen only while it lies inside.
  const option = name.closest<HTMLElement>('[role="option"]')!;
  expect(page.textContent).toBe('Page 1');
  expect(page.getBoundingClientRect().right).toBeLessThanOrEqual(option.getBoundingClientRect().right);
});
