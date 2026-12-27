/** jsdom has no layout and no `IntersectionObserver`, so only a browser can run the watcher. */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { watchElementMove } from './watchElementMove';

let page: HTMLDivElement | null = null;
let stop: (() => void) | null = null;
afterEach(() => {
  stop?.();
  page?.remove();
  stop = null;
  page = null;
});

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** A 200×100 box under a spacer whose height sets where the box sits. */
async function mount(): Promise<{ moveTo: (px: number) => void; box: HTMLDivElement }> {
  page = document.createElement('div');
  page.innerHTML = '<div style="height:80px"></div><div style="width:200px;height:100px"></div>';
  document.body.appendChild(page);
  const [spacer, box] = [...page.children] as HTMLDivElement[];
  return { moveTo: (px) => { spacer.style.height = `${px}px`; }, box };
}

/** Long enough for an observer made before it to have delivered its first report. */
const baseline = async () => { await frame(); await frame(); await new Promise((r) => setTimeout(r, 0)); };

describe('watchElementMove', () => {
  it('reports a move', async () => {
    const { moveTo, box } = await mount();
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    moveTo(0);
    await expect.poll(() => onMove.mock.calls.length).toBe(1);
  });

  it('reports a move that lands before the rebuilt frame has reported', async () => {
    const { moveTo, box } = await mount();
    const onMove = vi.fn(() => {
      // A microtask runs once the watcher has rebuilt its frame, and before that frame's first report.
      if (onMove.mock.calls.length === 1) queueMicrotask(() => moveTo(300));
    });
    stop = watchElementMove(box, onMove);
    await baseline();
    moveTo(0);
    await expect.poll(() => onMove.mock.calls.length).toBe(2);
  });

  it('reports a move made while the element is off the root', async () => {
    const { moveTo, box } = await mount();
    moveTo(5000);
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    moveTo(6000);
    await expect.poll(() => onMove.mock.calls.length, { timeout: 4000 }).toBeGreaterThanOrEqual(1);
  });

  it('picks a move up once an element that began with no size has one', async () => {
    const { moveTo, box } = await mount();
    box.style.height = '0';
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    box.style.height = '100px';
    await baseline();
    const before = onMove.mock.calls.length;
    moveTo(0);
    await expect.poll(() => onMove.mock.calls.length).toBeGreaterThan(before);
  });

  it('picks a move up once an element that lost its size mid-watch has it back', async () => {
    const { moveTo, box } = await mount();
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    box.style.height = '0';
    await baseline();
    await baseline();
    box.style.height = '100px';
    await baseline();
    const before = onMove.mock.calls.length;
    moveTo(0);
    await expect.poll(() => onMove.mock.calls.length).toBeGreaterThan(before);
  });

  // A sidebar settling narrower slides the pane beside it this way: the part an ancestor clipped comes into view as
  // the box moves, so the clipped box overlaps its old frame exactly as much as before.
  it('reports a move that brings the part a clipping ancestor hid into view', async () => {
    page = document.createElement('div');
    page.innerHTML =
      '<div style="width:250px;height:100px;overflow:hidden;position:relative">' +
      '<div style="position:absolute;left:100px;top:0;width:200px;height:100px"></div></div>';
    document.body.appendChild(page);
    const box = page.firstElementChild!.firstElementChild as HTMLDivElement;
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    await baseline();
    onMove.mockClear();
    box.style.left = '50px';
    await expect.poll(() => onMove.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  // A layout shift above a clipped pane moves the pane and its clip together. Moving away from the side the clip
  // hides, the part that shows stays inside the frame built round the whole box, and shows exactly as much.
  it('reports a move that carries the clipping ancestor with it', async () => {
    page = document.createElement('div');
    page.innerHTML =
      '<div style="margin-left:40px;width:200px;height:100px;overflow:hidden">' +
      '<div style="margin-left:-100px;width:300px;height:100px"></div></div>';
    document.body.appendChild(page);
    const clip = page.firstElementChild as HTMLDivElement;
    const box = clip.firstElementChild as HTMLDivElement;
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    await baseline();
    onMove.mockClear();
    clip.style.marginLeft = '38.75px';
    await expect.poll(() => onMove.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  // Hidden on both sides, the box can slide under a still clip with what shows changing neither place nor size.
  it('reports a move under a clip that hides both of its sides', async () => {
    page = document.createElement('div');
    page.innerHTML =
      '<div style="width:200px;height:100px;overflow:hidden;position:relative">' +
      '<div style="margin-left:-100px;width:400px;height:100px"></div></div>';
    document.body.appendChild(page);
    const box = page.firstElementChild!.firstElementChild as HTMLDivElement;
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    await baseline();
    onMove.mockClear();
    box.style.marginLeft = '-103px';
    await expect.poll(() => onMove.mock.calls.length, { timeout: 2000 }).toBeGreaterThanOrEqual(1);
  });

  it('reports a thin box shrinking along its longer axis', async () => {
    const { box } = await mount();
    box.style.width = '2px';
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    box.style.height = '80px';
    await expect.poll(() => onMove.mock.calls.length, { timeout: 750 }).toBe(1);
  });

  it.each([0.5, 2])('reports moves promptly inside a clipping root scaled by %s', async (scale) => {
    page = document.createElement('div');
    page.innerHTML =
      `<div style="position:relative;overflow:hidden;width:200px;height:100px;border:4px solid;transform-origin:0 0;transform:scale(${scale})">` +
      '<div style="position:absolute;left:40px;top:40px;width:12px;height:12px"></div></div>';
    document.body.appendChild(page);
    const box = page.firstElementChild!.firstElementChild as HTMLDivElement;
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    box.style.left = '65px';
    await expect.poll(() => onMove.mock.calls.length, { timeout: 750 }).toBeGreaterThanOrEqual(1);
  });

  it('stays quiet for a still element a clipping ancestor partly hides', async () => {
    page = document.createElement('div');
    page.innerHTML =
      '<div style="width:250px;height:100px;overflow:hidden;position:relative">' +
      '<div style="position:absolute;left:100px;top:0;width:200px;height:100px"></div></div>';
    document.body.appendChild(page);
    const box = page.firstElementChild!.firstElementChild as HTMLDivElement;
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    await baseline();
    onMove.mockClear();
    await new Promise((r) => setTimeout(r, 400));
    expect(onMove).not.toHaveBeenCalled();
  });

  it('stays quiet for a still element at a fractional, transformed position', async () => {
    const { box } = await mount();
    page!.style.cssText = 'transform: translate(3.3px, 7.7px) scale(1.37); transform-origin: 0 0';
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await new Promise((r) => setTimeout(r, 400));
    expect(onMove).not.toHaveBeenCalled();
  });

  it('stops reporting once stopped', async () => {
    const { moveTo, box } = await mount();
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    stop();
    moveTo(0);
    await baseline();
    await baseline();
    expect(onMove).not.toHaveBeenCalled();
  });

  it('reports a box shrinking inside its frame, and a move within the frame it had before', async () => {
    page = document.createElement('div');
    page.innerHTML = '<div style="width:200px;height:100px;margin:0 auto"></div>';
    page.style.width = '400px';
    document.body.appendChild(page);
    const box = page.firstElementChild as HTMLDivElement;
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    box.style.width = '160px';
    await expect.poll(() => onMove.mock.calls.length).toBe(1);
    await baseline();
    box.style.transform = 'translateX(-10px)';
    await expect.poll(() => onMove.mock.calls.length).toBe(2);
  });

  it.each(['in a shadow tree under the clip', 'slotted into a clip in a shadow tree'])('promptly reports a move of a fully clipped element %s', async (place) => {
    page = document.createElement('div');
    document.body.appendChild(page);
    const clip = document.createElement('div');
    clip.style.cssText = 'width:200px;height:100px;overflow:hidden';
    const box = document.createElement('div');
    box.style.cssText = 'width:50px;height:20px;margin-top:300px';
    if (place.startsWith('in')) {
      page.append(clip);
      clip.appendChild(document.createElement('div')).attachShadow({ mode: 'open' }).append(box);
    } else {
      page.attachShadow({ mode: 'open' }).append(clip);
      clip.append(document.createElement('slot'));
      page.append(box);
    }
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    await baseline();
    onMove.mockClear();
    clip.scrollTop = 150;
    await expect.poll(() => onMove.mock.calls.length, { timeout: 500 }).toBeGreaterThanOrEqual(1);
  });

  it('reports a thin box narrowing', async () => {
    const { box } = await mount();
    box.style.width = '3px';
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    await baseline();
    onMove.mockClear();
    box.style.width = '2px';
    await expect.poll(() => onMove.mock.calls.length, { timeout: 2000 }).toBe(1);
  });

  it('reports a move under a local pixel in a clipping root scaled up', async () => {
    page = document.createElement('div');
    page.innerHTML =
      '<div style="position:relative;overflow:hidden;width:200px;height:100px;transform-origin:0 0;transform:scale(4)">' +
      '<div style="position:absolute;left:20.25px;top:20.25px;width:40px;height:40px"></div></div>';
    document.body.appendChild(page);
    const box = page.firstElementChild!.firstElementChild as HTMLDivElement;
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    await baseline();
    onMove.mockClear();
    box.style.transform = 'translateX(0.5px)';
    await expect.poll(() => onMove.mock.calls.length, { timeout: 2000 }).toBeGreaterThanOrEqual(1);
  });

  // Each pair of boxes fills the outer frame alike, and the inner one within the slack its thresholds leave.
  it.each([
    ['a small box narrowing by a pixel', [0, 0, 4, 4], [0, 0, 3, 4]],
    ['a width and a height changing together', [0, 0, 1000, 100.2], [1, 0, 998, 100.4]],
  ])('reports %s', async (_, from, to) => {
    page = document.createElement('div');
    page.style.cssText = 'position:fixed;left:0;top:0';
    const box = page.appendChild(document.createElement('div'));
    const place = ([left, top, width, height]: number[]) => {
      box.style.cssText = `position:absolute;left:${left}px;top:${top}px;width:${width}px;height:${height}px`;
    };
    place(from);
    document.body.appendChild(page);
    const onMove = vi.fn();
    stop = watchElementMove(box, onMove);
    await baseline();
    await baseline();
    onMove.mockClear();
    place(to);
    await expect.poll(() => onMove.mock.calls.length, { timeout: 2500 }).toBe(1);
  });
});
