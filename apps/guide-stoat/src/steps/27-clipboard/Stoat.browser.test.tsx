import '@weasel-js/theme/tokens.css';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

// The browser's own download and file picker can't be driven from a test: Save hands its file here, and Open gets it back.
const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  downloadBlob: (blob: Blob) => { disk.file = blob; },
  pickFile: async () => (disk.file ? new File([disk.file], 'stoat.json') : null),
}));

/** What each copy would have put on the system clipboard, which every test on the machine shares: kept here. */
const copies: ClipboardItem[][] = [];

// A carry finds the canvas under the pointer by a hit test, which answers only inside the viewport. Wide enough, too,
// for the canvas at its full 560 by 320 beside the sidebar, so its CSS pixels are the points below. The frame tests
// set their own.
beforeEach(async () => {
  await page.viewport(1200, 900);
  vi.spyOn(navigator.clipboard, 'write').mockImplementation(async (items) => { copies.push(items); });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  copies.length = 0;
  disk.file = null;
  // The seam's width is a preference, kept in local storage, which a frame test sets.
  localStorage.clear();
});

type At = { x: number; y: number };
type Box = At & { width: number; height: number };
type Mods = { shiftKey?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean };

/** Held on a click of a list row to add it to the selection: Cmd on Apple platforms, Ctrl elsewhere. */
const EXTEND = { metaKey: true, ctrlKey: true };
/** Start's fill, the connection handle's, and a link's line. */
const START = '#9ecae1';
const HANDLE = '#08519c';
const LINK = '#525252';
/** Start's pose on the first page, whose corner is the world origin: at 100% these are CSS pixels too. */
const START_POSE: Box = { x: 40, y: 40, width: 120, height: 80 };
/** Work's pose on the first page: its group's corner at (210, 30), plus its own corner at (10, 10). */
const WORK_POSE: Box = { x: 220, y: 40, width: 120, height: 80 };
const GROUP = 'Group (Work, Done)';
const centerOf = (box: Box): At => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
/** Inside a box near its top-left corner, clear of its rounded corner, its label, and the grid's lines. */
const inside = (box: Box): At => ({ x: box.x + 13, y: box.y + 13 });
/** Start's handle, 20 pixels off the middle of its right edge, and a point on a level link from Start to Work. */
const START_RIGHT = START_POSE.x + START_POSE.width;
const ON_HANDLE: At = { x: START_RIGHT + 20, y: centerOf(START_POSE).y };
const ON_LINK: At = { x: START_RIGHT + (2 * (WORK_POSE.x - START_RIGHT)) / 3, y: centerOf(START_POSE).y };
/** How far a paste lands from what was copied, on each axis. */
const PASTE_OFFSET = 12;
/** The canvas's size, and so the middle of its view at 100%. */
const VIEW_CENTER: At = { x: 560 / 2, y: 320 / 2 };
/** A stencil's box. */
const STENCIL = { width: 120, height: 80 };
/** Where the tests drop and let go: on the first page, between Start and the group. */
const DROP_AT: At = { x: 185, y: 140 };
/** The size of the image file the drop test makes. */
const PICTURE = { width: 40, height: 20 };

/** Checks a pose to a hundredth of a unit: a point sent through client coordinates comes back rounded. `digits` is
 *  0, which is half a unit, for a point a drag event carried: its client point is whole pixels, and the canvas does
 *  not start on one. */
function expectPose(pose: Box | undefined, want: Box, digits = 2) {
  for (const key of ['x', 'y', 'width', 'height'] as const) expect(pose?.[key]).toBeCloseTo(want[key], digits);
}

/** One frame of the page. */
const frame = () => new Promise((done) => requestAnimationFrame(done));

/** A node in a saved file, as far as these tests read one. */
interface SavedNode {
  id: string;
  parent?: string;
  pose: Box;
  dependsOn?: string[];
  data?: { role?: string; text?: string; fill?: { paint?: { color?: string } }; image?: { src: string } };
}

/** The nodes in the file Save last wrote, and a way to find a box by its label's text. */
async function saved() {
  const file = JSON.parse(await disk.file!.text()) as { scene: { nodes: SavedNode[] } };
  const nodes = file.scene.nodes;
  /** The text of a box's label: its child that is one. */
  const labelOf = (id: string) => nodes.find((n) => n.parent === id && n.data?.role === 'label')?.data?.text;
  const boxes = (label: string) => nodes.filter((n) => n.data?.role === 'box' && labelOf(n.id) === label);
  return { nodes, labelOf, boxes };
}

/** A PNG file of one flat color, drawn here so the test fetches nothing. */
async function pngFile({ width, height }: { width: number; height: number }): Promise<File> {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d95f0e';
  ctx.fillRect(0, 0, width, height);
  const blob = await new Promise<Blob>((done) => canvas.toBlob((b) => done(b!), 'image/png'));
  return new File([blob], 'picture.png', { type: 'image/png' });
}

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Stoat at 100%, where a world unit is a CSS pixel on the first page, and ways to press on the canvas, drop a file on
 *  it, carry a stencil over it, and read the history, the list of boxes, and the status line. */
async function atHome() {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  // A carry asks the page what is under the pointer, which it can answer only for what is scrolled into view.
  canvas.scrollIntoView({ block: 'center' });
  const button = (name: string) => view.getByRole('button', { name }) as HTMLButtonElement;
  /** Whether a button's action refuses. The kit leaves a button that has a reason focusable and marks it
   *  `aria-disabled`, so its tooltip can say why; one with no reason is natively disabled. */
  const refused = (name: string) => button(name).disabled || button(name).getAttribute('aria-disabled') === 'true';
  fireEvent.click(button('100%'));
  await expect.poll(() => colorAt(canvas, inside(START_POSE))).toBe(START);
  /** A canvas point in client coordinates. */
  const client = (at: At): At => {
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + at.x, y: rect.top + at.y };
  };
  const pointer = (type: string, at: At, mods: Mods = {}) => {
    const { x, y } = client(at);
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...mods,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y,
    }));
  };
  /** Presses at `from`, moves in steps to `to`, and lets go there. */
  const drag = (from: At, to: At, mods: Mods = {}) => {
    pointer('pointerdown', from, mods);
    for (let i = 1; i <= 10; i++) {
      pointer('pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 }, mods);
    }
    pointer('pointerup', to, mods);
  };
  /** A press and release at one point. */
  const click = (at: At, mods: Mods = {}) => {
    pointer('pointerdown', at, mods);
    pointer('pointerup', at, mods);
  };
  /** Keys and pastes go to the canvas last pressed. A middle press, let go where it went down, starts no gesture. */
  const takeKeys = () => {
    const { x, y } = client(VIEW_CENTER);
    for (const type of ['pointerdown', 'pointerup']) {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
        button: 1, buttons: type === 'pointerup' ? 0 : 4, clientX: x, clientY: y,
      }));
    }
  };
  /** Drops files on the canvas as the system would: a drag coming over it, then let go. A drag event's client point
   *  is whole pixels, so this answers the canvas point the drop really landed on. */
  const drop = (at: At, files: File[]): At => {
    const dataTransfer = new DataTransfer();
    for (const file of files) dataTransfer.items.add(file);
    const { x, y } = client(at);
    const init = { bubbles: true, cancelable: true, dataTransfer, clientX: x, clientY: y };
    const event = new DragEvent('drop', init);
    for (const type of ['dragenter', 'dragover']) canvas.dispatchEvent(new DragEvent(type, init));
    canvas.dispatchEvent(event);
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const stencils = within(view.getByRole('toolbar', { name: 'Stencils' }));
  const stencil = (name: string) => stencils.getByRole('button', { name });
  const carrying = (target: EventTarget, type: string, at: At) => target.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: at.x, clientY: at.y,
  }));
  let carried: HTMLElement | null = null;
  /** Presses on a stencil and moves, the button still held, through each client point in turn. The press is captured
   *  to the stencil's button, so the moves are the document's to hear, not the canvas's. */
  const carry = async (name: string, ...through: At[]) => {
    const source = stencil(name);
    carried = source;
    const rect = source.getBoundingClientRect();
    let from: At = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    await act(async () => {
      carrying(source, 'pointerdown', from);
      for (const to of through) {
        const start = from;
        for (let i = 1; i <= 8; i++) {
          carrying(document, 'pointermove', {
            x: start.x + ((to.x - start.x) * i) / 8, y: start.y + ((to.y - start.y) * i) / 8,
          });
        }
        from = to;
      }
    });
  };
  /** Lets the carry go at a client point. A browser follows the release of a captured press with a click on the
   *  button that held it, so one is sent here too, counting the press as a pointer's click does: the palette must
   *  leave it alone, or it would add a box of its own. */
  const letGo = async (at: At) => {
    await act(async () => {
      carrying(document, 'pointerup', at);
      if (carried) fireEvent.click(carried, { detail: 1 });
    });
  };
  const ghost = () => document.querySelector('.stoat-stencil-ghost');
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.getAllByRole('option').map((option) => option.textContent);
  const list = within(view.getByRole('listbox', { name: 'Boxes' }));
  /** The rows of the "Boxes" list with this name. A row's label is its node's name, which for a box is its label's
   *  text, then its page's. */
  const nameOf = (option: HTMLElement) => option.querySelector('.stoat-list-row')?.firstElementChild?.textContent;
  const rows = (name: string) => list.queryAllByRole('option').filter((option) => nameOf(option) === name);
  const selected = (name: string) => rows(name).map((row) => row.getAttribute('aria-selected') === 'true');
  const status = view.getByRole('status', { name: 'File status' });
  return {
    view, canvas, button, refused, client, drag, click, takeKeys, drop, stencil, carry, letGo, ghost, entries, rows, selected,
    status,
  };
}

it('pastes a copy of a box with its label, as one entry that undo takes back', async () => {
  const { button, refused, entries, rows, selected } = await atHome();
  // The kit's actions refuse with nothing to act on: nothing selected to copy, and nothing copied to paste.
  expect(refused('Copy')).toBe(true);
  expect(refused('Paste')).toBe(true);
  fireEvent.click(rows('Start')[0]);
  await expect.poll(() => refused('Copy')).toBe(false);

  // A copy writes nothing to the document, so the history stays as it was, and Paste has something to paste.
  const before = entries();
  fireEvent.click(button('Copy'));
  await expect.poll(() => refused('Paste')).toBe(false);
  expect(entries()).toEqual(before);

  // The pointer is on the button, not over a canvas, so the paste lands by the offset. The copy is selected.
  fireEvent.click(button('Paste'));
  await expect.poll(entries).toEqual([...before, 'Paste']);
  await expect.poll(() => selected('Start').sort()).toEqual([false, true]);

  // The label came with its box, under an id of its own, and the copy is on the page its original is on.
  fireEvent.click(button('Save'));
  const { boxes } = await saved();
  const starts = boxes('Start');
  expect(starts).toHaveLength(2);
  const copy = starts.find((box) => box.id !== 'start');
  expect(copy?.parent).toBe('page-1');
  expectPose(copy?.pose, { ...START_POSE, x: START_POSE.x + PASTE_OFFSET, y: START_POSE.y + PASTE_OFFSET });

  fireEvent.click(button('Undo'));
  await expect.poll(() => rows('Start')).toHaveLength(1);
});

it('pastes into the group the canvas has entered', async () => {
  const { button, refused, click, entries, rows, selected } = await atHome();
  fireEvent.click(rows('Start')[0]);
  await expect.poll(() => refused('Copy')).toBe(false);
  fireEvent.click(button('Copy'));
  await expect.poll(() => refused('Paste')).toBe(false);

  // A double-click on Work enters its group: two clicks in one place.
  click(inside(WORK_POSE));
  click(inside(WORK_POSE));
  await expect.poll(() => selected(GROUP)).toEqual([true]);
  await frame();
  await frame();

  // The clipboard's adapter asks the `insertInto` dep where a paste lands, as the canvas's own does for Cmd+V.
  const before = entries();
  fireEvent.click(button('Paste'));
  await expect.poll(entries).toEqual([...before, 'Paste']);
  fireEvent.click(button('Save'));
  const { boxes } = await saved();
  expect(boxes('Start').find((box) => box.id !== 'start')?.parent).toBe('group');
});

it('pastes into a second document what the first copied, from the text the copy wrote for the clipboard', async () => {
  const first = await atHome();
  fireEvent.click(first.rows('Start')[0]);
  await expect.poll(() => first.refused('Copy')).toBe(false);
  fireEvent.click(first.button('Copy'));
  await expect.poll(() => copies).toHaveLength(1);
  // The plain-text flavor: the one flavor of a copy a paste event carries.
  const text = await (await copies[0][0].getType('text/plain')).text();
  cleanup();

  // A new document, which holds no copy of its own. The paste arrives as an event, as Cmd+V or Ctrl+V sends one.
  const second = await atHome();
  expect(second.refused('Paste')).toBe(true);
  second.takeKeys();
  const before = second.entries();
  const clipboardData = new DataTransfer();
  clipboardData.setData('text/plain', text);
  document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  await expect.poll(second.entries).toEqual([...before, 'Paste']);
  await expect.poll(() => second.rows('Start')).toHaveLength(2);
});

it('leaves out a link copied alone, and pastes one copied with its boxes so that it follows the copies', async () => {
  const { canvas, button, refused, drag, click, entries, rows, selected, status } = await atHome();
  // Link Start to Work: select Start, wait for its handle, and drag from the handle onto Work.
  fireEvent.click(rows('Start')[0]);
  await expect.poll(() => colorAt(canvas, ON_HANDLE)).toBe(HANDLE);
  const before = entries();
  drag(ON_HANDLE, centerOf(WORK_POSE));
  await expect.poll(entries).toEqual([...before, 'Connect']);
  await expect.poll(() => colorAt(canvas, ON_LINK)).toBe(LINK);

  // The link alone. Pasted, it would follow the originals, so the paste makes nothing and says why.
  click(ON_LINK);
  await expect.poll(() => selected('Start')).toEqual([false]);
  fireEvent.click(button('Copy'));
  await expect.poll(() => refused('Paste')).toBe(false);
  fireEvent.click(button('Paste'));
  await expect.poll(() => status.textContent).toContain('Paste left out 1');
  expect(entries()).toEqual([...before, 'Connect']);

  // The link, Start, and the group Work is in.
  fireEvent.click(rows('Start')[0], EXTEND);
  fireEvent.click(rows(GROUP)[0], EXTEND);
  await expect.poll(() => selected(GROUP)).toEqual([true]);
  fireEvent.click(button('Copy'));
  fireEvent.click(button('Paste'));
  await expect.poll(entries).toEqual([...before, 'Connect', 'Paste']);

  // The pasted link names the pasted boxes, in the order the original names Start and Work.
  fireEvent.click(button('Save'));
  const { nodes, labelOf } = await saved();
  const links = nodes.filter((n) => n.data?.role === 'link');
  expect(links).toHaveLength(2);
  const pasted = links.find((link) => !link.dependsOn?.includes('start'))?.dependsOn ?? [];
  expect(pasted).not.toContain('work');
  expect(pasted.map(labelOf)).toEqual(['Start', 'Work']);
});

it('makes a picture of a dropped image file, centered on the drop, that a saved file carries', async () => {
  const { button, drop, entries, rows, status } = await atHome();
  const before = entries();
  const landed = drop(DROP_AT, [await pngFile(PICTURE)]);
  await expect.poll(entries).toEqual([...before, 'Insert image']);
  await expect.poll(() => rows('Picture')).toHaveLength(1);

  // An image node, on the page under the drop, at the file's own size. Its pixels are in its data, as a `data:` URI.
  fireEvent.click(button('Save'));
  const picture = (await saved()).nodes.find((n) => n.data?.image !== undefined);
  expect(picture?.parent).toBe('page-1');
  expectPose(picture?.pose, { x: landed.x - PICTURE.width / 2, y: landed.y - PICTURE.height / 2, ...PICTURE }, 0);
  expect(picture?.data?.image?.src).toMatch(/^data:image\/png;base64,/);

  // Undone after saving: Open brings the picture back from the file alone.
  fireEvent.click(button('Undo'));
  await expect.poll(() => rows('Picture')).toHaveLength(0);
  fireEvent.click(button('Open'));
  await expect.poll(() => status.textContent).toContain('Opened stoat.json');
  await expect.poll(() => rows('Picture')).toHaveLength(1);
});

it('lands a stencil as a box where its carry is let go, and in the middle of the view on a click', async () => {
  const { canvas, button, client, stencil, carry, letGo, ghost, entries, rows } = await atHome();
  const before = entries();
  // A click hands the canvas the stencil as content. Nothing says where, so it lands in the middle of the view.
  fireEvent.click(stencil('Note'));
  await expect.poll(entries).toEqual([...before, 'Draw box']);

  // A carry: the ghost follows the pointer while the button is down, and the box lands where it comes up.
  const at = client(DROP_AT);
  expect(document.elementFromPoint(at.x, at.y)).toBe(canvas);
  await carry('Step', at);
  expect(ghost()).not.toBeNull();
  await letGo(at);
  await expect.poll(entries).toEqual([...before, 'Draw box', 'Draw box']);
  expect(ghost()).toBeNull();
  await expect.poll(() => rows('Note')).toHaveLength(1);
  await expect.poll(() => rows('Step')).toHaveLength(1);

  // Each is a box in its stencil's fill, with its label, on the first page, centered where it arrived.
  fireEvent.click(button('Save'));
  const { boxes } = await saved();
  const centered = (center: At) => ({ x: center.x - STENCIL.width / 2, y: center.y - STENCIL.height / 2, ...STENCIL });
  const [note] = boxes('Note');
  expectPose(note.pose, centered(VIEW_CENTER));
  expect(note.data?.fill?.paint?.color).toBe('#fff7bc');
  const [step] = boxes('Step');
  expect(step.parent).toBe('page-1');
  expectPose(step.pose, centered(DROP_AT));
  expect(step.data?.fill?.paint?.color).toBe('#deebf7');
});

it('adds nothing when a carry that came over the canvas is let go outside it', async () => {
  const { button, client, carry, letGo, ghost, entries, rows } = await atHome();
  const before = entries();
  const off = button('Save').getBoundingClientRect();
  const outside: At = { x: off.left + off.width / 2, y: off.top + off.height / 2 };
  // Over the canvas, then off it: leaving ends the canvas's part of the carry, and the release lands on no canvas.
  await carry('Risk', client(DROP_AT), outside);
  expect(ghost()).not.toBeNull();
  await letGo(outside);
  await frame();
  await frame();
  expect(ghost()).toBeNull();
  expect(entries()).toEqual(before);
  expect(rows('Risk')).toHaveLength(0);
});

it.each([
  ['the page', 'Show page-1 (page)', ['Page 2']],
  ['the page run', /^Show .* \(page run\)$/, []],
])("hides Page 1's caption with %s, and brings it back on undo", async (_name, row, left) => {
  const { view, button } = await atHome();
  const captions = () => [...view.container.querySelectorAll<HTMLElement>('.stoat-page-caption')].map((c) => c.textContent);
  expect(captions()).toEqual(['Page 1', 'Page 2']);
  fireEvent.click(view.getByRole('checkbox', { name: row }));
  await expect.poll(captions).toEqual(left);
  fireEvent.click(button('Undo'));
  await expect.poll(captions).toEqual(['Page 1', 'Page 2']);
});

it('steps Next page and Fit page among the shown pages only', async () => {
  const { view, button } = await atHome();
  fireEvent.click(view.getByRole('checkbox', { name: 'Show page-1 (page)' }));
  const caption = () => view.container.querySelector<HTMLElement>('.stoat-page-caption');
  await expect.poll(() => caption()?.textContent).toBe('Page 2');
  const at = () => caption()!.style.getPropertyValue('--at-x');
  fireEvent.click(button('Next page'));
  await expect.poll(at).not.toBe('');
  const onPage2 = at();
  // With Page 1 hidden, Page 2 is the only page to go to, so the next one is Page 2 again, and so is the one fitted.
  fireEvent.click(button('Next page'));
  await frame();
  await frame();
  expect(at()).toBe(onPage2);
  fireEvent.click(button('Fit page'));
  await frame();
  await frame();
  expect(at()).toBe(onPage2);
});

it.each<[string, Mods]>([
  ['Shift', { shiftKey: true }], ['Alt', { altKey: true }], ['Ctrl', { ctrlKey: true }], ['Meta', { metaKey: true }],
])('takes a press on a connection handle with %s held: a click links nothing, and a drag links', async (_key, mods) => {
  const warn = vi.spyOn(console, 'warn');
  const { view, canvas, click, drag, entries, rows } = await atHome();
  fireEvent.click(rows('Start')[0]);
  await expect.poll(() => colorAt(canvas, ON_HANDLE)).toBe(HANDLE);
  const before = entries();
  click(ON_HANDLE, mods);
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  await expect.poll(() => log.textContent).toContain('stoat.connect.grab');
  expect(entries()).toEqual(before);
  drag(ON_HANDLE, centerOf(WORK_POSE), mods);
  await expect.poll(entries).toEqual([...before, 'Connect']);
  expect(warn.mock.calls.flat().filter((text) => String(text).includes('exclusive claim'))).toEqual([]);
});

/** Stoat in a frame `width` wide, its seam sent to one end by `key`, once the canvas has the size its stage gives it. */
async function inFrame(width: number, key: 'Home' | 'End') {
  await page.viewport(width, 800);
  const view = render(<div style={{ width, height: 800 }}><Stoat /></div>);
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  const stage = view.container.querySelector<HTMLElement>('.stoat-stage')!;
  const canvas = stage.querySelector('canvas')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  // Stacked, there is no seam.
  const seam = view.queryByRole('separator', { name: 'Resize panels' });
  if (seam) fireEvent.keyDown(seam, { key });
  await expect.poll(() => canvas.getBoundingClientRect().width).toBe(stage.clientWidth);
  // The canvas learns its new size from a resize observer, a frame after layout; Fit page fits the size it knows.
  await expect.poll(() => canvas.width).toBe(Math.round(stage.clientWidth * devicePixelRatio));
  return { view, app, stage, canvas, panels };
}

it.each([832, 420])('keeps the widest sidebar inside a %ipx frame, and fits the whole page beside it', async (width) => {
  const { view, app, stage, canvas, panels } = await inFrame(width, 'End');
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);

  // Just inside each of the first page's corners the canvas shows the paper, and in its margin it shows none.
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const scale = Math.min((w - 32) / 600, (h - 32) / 300);
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((y) => ({ x: w / 2 + x * (300 * scale - 4), y: h / 2 + y * (150 * scale - 4) })));
  const onPage = () => corners.map((at) => colorAt(canvas, at) !== colorAt(canvas, { x: 4, y: h / 2 }));
  await expect.poll(onPage).toEqual([true, true, true, true]);

  // The chrome over the canvas sits on the narrowed stage: the keymap's keys and the first page's caption.
  const inside = stage.getBoundingClientRect();
  for (const selector of ['.stoat-keymap', '.stoat-page-caption']) {
    const rect = view.container.querySelector(selector)!.getBoundingClientRect();
    expect(rect.left).toBeGreaterThanOrEqual(inside.left);
    expect(rect.right).toBeLessThanOrEqual(inside.right + 1);
  }
});

// A 600px frame with the widest sidebar leaves the least stage beside it; a 1200px frame with the narrowest, the most.
it.each([[600, 'End', 160], [1200, 'Home', 560]] as const)(
  'keeps the Arrange keys and the last operation apart and on the stage in a %ipx frame',
  async (width, key, stageWidth) => {
    const { view, stage, canvas } = await inFrame(width, key);
    expect(Math.abs(stage.getBoundingClientRect().width - stageWidth)).toBeLessThanOrEqual(1);
    const tap = (letter: string) => {
      for (const type of ['keydown', 'keyup']) {
        window.dispatchEvent(new KeyboardEvent(type, {
          key: letter, code: `Key${letter.toUpperCase()}`, bubbles: true, cancelable: true,
        }));
      }
    };
    // A box drawn with the box tool, R, is the last operation, so its panel shows.
    tap('r');
    await expect.poll(() => view.getByRole('button', { name: 'Box' }).getAttribute('aria-current')).toBe('true');
    const rect = canvas.getBoundingClientRect();
    const at = (x: number, y: number) => ({
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0,
      clientX: rect.left + x, clientY: rect.top + y,
    });
    canvas.dispatchEvent(new PointerEvent('pointerdown', { ...at(20, 200), buttons: 1 }));
    for (let i = 1; i <= 10; i++) {
      canvas.dispatchEvent(new PointerEvent('pointermove', { ...at(20 + 12 * i, 200 + 8 * i), buttons: 1 }));
    }
    canvas.dispatchEvent(new PointerEvent('pointerup', { ...at(140, 280), buttons: 0 }));
    await expect.poll(() => view.container.querySelector('.stoat-last-operation')).not.toBeNull();
    tap('a');
    const keys = view.container.querySelector<HTMLElement>('.stoat-keymap')!;
    await expect.poll(() => keys.textContent).toContain('Arrange');
    const panel = view.container.querySelector<HTMLElement>('.stoat-last-operation')!;
    const on = stage.getBoundingClientRect();
    const [a, b] = [keys.getBoundingClientRect(), panel.getBoundingClientRect()];
    for (const rect of [a, b]) {
      expect(rect.width * rect.height).toBeGreaterThan(0);
      expect(rect.left).toBeGreaterThanOrEqual(on.left - 0.5);
      expect(rect.right).toBeLessThanOrEqual(on.right + 0.5);
      expect(rect.top).toBeGreaterThanOrEqual(on.top - 0.5);
      expect(rect.bottom).toBeLessThanOrEqual(on.bottom + 0.5);
    }
    const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    expect(overlap).toBe(false);
  },
);

it('fits the overview to the stacked sidebar of a 240px frame, every page inside it', async () => {
  await page.viewport(240, 800);
  const view = render(<div style={{ width: 240, height: 800 }}><Stoat /></div>);
  const body = view.container.querySelector<HTMLElement>('.stoat-body')!;
  await expect.poll(() => body.hasAttribute('data-stacked')).toBe(true);
  const panels = view.getByRole('complementary', { name: 'Panels' });
  const box = view.getByRole('group', { name: 'Overview' });
  const overview = box.querySelector('canvas')!;
  expect(box.clientWidth).toBeLessThan(240);
  await expect.poll(() => overview.width).toBe(Math.round(box.clientWidth * devicePixelRatio));
  expect(panels.scrollWidth).toBe(panels.clientWidth);
  expect(overview.getBoundingClientRect().right).toBeLessThanOrEqual(panels.getBoundingClientRect().right);
  // Along the middle row the paper starts and ends inside the canvas: no page runs off either edge.
  const { width: w, height: h } = overview.getBoundingClientRect();
  const paper = () => {
    const xs = Array.from({ length: Math.floor(w) }, (_, x) => x)
      .filter((x) => colorAt(overview, { x, y: h / 2 }) === '#ffffff');
    return xs.length > 0 && xs[0] > 0 && xs[xs.length - 1] < Math.floor(w) - 1;
  };
  await expect.poll(paper).toBe(true);
});

it('keeps the whole overview in the sidebar at its narrowest', async () => {
  const { panels } = await inFrame(832, 'Home');
  expect(panels.clientWidth).toBeGreaterThanOrEqual(240);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
});

it("keeps a group's page in its row of the list at the narrowest sidebar", async () => {
  const { panels } = await inFrame(832, 'Home');
  const name = [...panels.querySelectorAll<HTMLElement>('.stoat-list-name')].find((el) => el.textContent === GROUP)!;
  const pageName = name.parentElement!.querySelector<HTMLElement>('.stoat-list-page')!;
  // The option clips what overflows it, so the page is seen only while it lies inside.
  const option = name.closest<HTMLElement>('[role="option"]')!;
  expect(pageName.textContent).toBe('Page 1');
  expect(pageName.getBoundingClientRect().right).toBeLessThanOrEqual(option.getBoundingClientRect().right);
});

it('keeps the log and the sidebar their height in a short frame, and scrolls to them', async () => {
  await page.viewport(1000, 300);
  const view = render(<div style={{ height: 300 }}><Stoat /></div>);
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  const canvas = view.container.querySelector('canvas')!;
  for (let i = 0; i < 8; i++) {
    const rect = canvas.getBoundingClientRect();
    const at = { bubbles: true, pointerId: 1, isPrimary: true, button: 0, clientX: rect.left + 300, clientY: rect.top + 315 };
    canvas.dispatchEvent(new PointerEvent('pointerdown', { ...at, buttons: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { ...at, buttons: 0 }));
  }
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  await expect.poll(() => log.children.length).toBe(5);
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  expect(log.getBoundingClientRect().height).toBeCloseTo(6 * rem, 0);
  expect(log.scrollHeight).toBeGreaterThan(log.clientHeight);

  const main = view.container.querySelector('.stoat-main')!.getBoundingClientRect();
  const panels = view.getByRole('complementary', { name: 'Panels' });
  expect(panels.getBoundingClientRect().height).toBeCloseTo(main.height, 0);
  expect(panels.scrollHeight).toBeGreaterThan(panels.clientHeight);

  app.scrollTop = app.scrollHeight;
  expect(log.getBoundingClientRect().bottom).toBeLessThanOrEqual(app.getBoundingClientRect().bottom);
});
