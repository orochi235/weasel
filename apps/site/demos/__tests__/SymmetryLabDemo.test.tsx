import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { GROUP_ID, PETAL_ID, SymmetryLabDemo } from '../SymmetryLabDemo';
import { withIcons } from '../../testIcons';
import type { SymmetryController } from '@weasel-js/symmetry';

// The lab's controller, to edit its group as a canvas handle does.
const made = vi.hoisted(() => ({ ctrl: null as SymmetryController | null }));
vi.mock('@weasel-js/symmetry', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/symmetry')>();
  return { ...real, createSymmetry: (...args: Parameters<typeof real.createSymmetry>) => (made.ctrl = real.createSymmetry(...args)) };
});

// windease lays a lab's tiles out only once something measures them, and
// jsdom ships no ResizeObserver.
beforeAll(() => {
  window.history.replaceState(null, '', '/?test=1');
  if (typeof globalThis.ResizeObserver !== 'undefined') return;
  globalThis.ResizeObserver = class {
    #cb: ResizeObserverCallback;
    constructor(cb: ResizeObserverCallback) {
      this.#cb = cb;
    }
    observe(target: Element) {
      this.#cb([{ target, contentRect: { width: 800, height: 600, x: 0, y: 0, top: 0, left: 0 } } as ResizeObserverEntry], this);
    }
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(() => {
  cleanup();
  delete window.__weaselTest;
});

type Node = {
  id: string; parent?: string;
  pose: { x: number; y: number; width: number; height: number };
  data: { path?: { coords: ArrayLike<number> }; symmetry?: { glideRows?: boolean; kind?: string } };
};
const nodes = () => window.__weaselTest!.getScene().nodes as unknown as Node[];
const node = (id: string) => nodes().find((n) => n.id === id)!;

// jsdom's canvas rect is all zeros and the view is identity, so client
// coords are world coords.
function drag(canvas: Element, [x0, y0]: number[], [x1, y1]: number[]) {
  const at = (type: string, x: number, y: number) =>
    canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0, buttons: 1 }));
  act(() => {
    at('pointerdown', x0, y0);
    at('pointermove', (x0 + x1) / 2, (y0 + y1) / 2);
    at('pointermove', x1, y1);
    at('pointerup', x1, y1);
  });
}

async function mount() {
  const { container } = await renderSettled(<SymmetryLabDemo />, { wrapper: withIcons });
  const canvas = container.querySelector('.lk-trial-scene canvas');
  if (!canvas) throw new Error('no scene canvas in the trial');
  return canvas;
}

/** Glide rows shows only on a wallpaper whose glide is on. */
async function showGlideRows() {
  act(() => { fireEvent.click(screen.getByRole('button', { name: /Kind$/ })); });
  act(() => { fireEvent.click(screen.getByRole('option', { name: 'Wallpaper' })); });
  const glide = screen.getByRole('checkbox', { name: 'Glide' });
  if (!(glide as HTMLInputElement).checked) await userEvent.click(glide);
}

describe('SymmetryLabDemo', () => {
  it('keeps the petal its own mirror image when its tip handle is dragged', async () => {
    const canvas = await mount();
    drag(canvas, [435, 275], [470, 300]);
    const { data, pose } = node(PETAL_ID);
    // The petal is stored in the group's frame, whose origin is the group's center.
    const origin = node(GROUP_ID).pose.y;
    const c = data.path!.coords;
    const ys: number[] = [];
    for (let i = 1; i < c.length; i += 2) ys.push(c[i] + pose.y + origin);
    // Mirrored across y = 240, every y has its partner at 480 - y.
    const sorted = [...ys].sort((a, b) => a - b);
    sorted.forEach((y, i) => expect(y + sorted[sorted.length - 1 - i]).toBeCloseTo(480, 3));
    expect(Math.max(...ys)).toBeCloseTo(300, 3);
  });

  it('draws a new shape into the group', async () => {
    const canvas = await mount();
    await userEvent.click(screen.getByRole('button', { name: /^Rectangle/ }));
    const before = nodes().length;
    drag(canvas, [100, 60], [140, 90]);
    const added = nodes().slice(before);
    expect(added).toHaveLength(1);
    expect(added[0].parent).toBe(GROUP_ID);
  });

  it('draws at the top of the tree once Draw into the group is off', async () => {
    const canvas = await mount();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Draw into the group' }));
    await userEvent.click(screen.getByRole('button', { name: /^Rectangle/ }));
    const before = nodes().length;
    drag(canvas, [100, 60], [140, 90]);
    expect(nodes().slice(before).map((n) => n.parent ?? null)).toEqual([null]);
  });

  it("drags the group's center with Draw into the group off", async () => {
    const canvas = await mount();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Draw into the group' }));
    const start = { ...node(GROUP_ID).pose };
    drag(canvas, [320, 240], [360, 270]);
    expect(node(GROUP_ID).pose.x - start.x).toBeCloseTo(40, 3);
    expect(node(GROUP_ID).pose.y - start.y).toBeCloseTo(30, 3);
  });

  it('turns the glide onto rows and back from its checkbox', async () => {
    await mount();
    expect(screen.queryByRole('checkbox', { name: 'Glide rows' })).toBeNull();
    await showGlideRows();
    const rows = screen.getByRole('checkbox', { name: 'Glide rows' });
    expect(rows).not.toBeChecked();
    await userEvent.click(rows);
    expect(node(GROUP_ID).data.symmetry?.glideRows).toBe(true);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Glide rows' }));
    expect(node(GROUP_ID).data.symmetry?.glideRows ?? false).toBe(false);
  });

  it('takes back a panel edit, panel and group together, in one Undo', async () => {
    const errors = vi.spyOn(console, 'error');
    await mount();
    await showGlideRows();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Glide rows' }));
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('checkbox', { name: 'Glide rows' })).not.toBeChecked();
    expect(node(GROUP_ID).data.symmetry?.glideRows ?? false).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(screen.getByRole('checkbox', { name: 'Glide rows' })).toBeChecked();
    expect(node(GROUP_ID).data.symmetry?.glideRows).toBe(true);
    // A panel write notifies the scene, whose subscriber must not write it again.
    expect(errors).not.toHaveBeenCalledWith('weasel: a subscriber threw', expect.anything());
    errors.mockRestore();
  });

  it("takes back a drag of the group's center, panel and group together, in one Undo", async () => {
    const canvas = await mount();
    const centerX = () => Number((screen.getByRole('spinbutton', { name: /Center x/ }) as HTMLInputElement).value);
    const centerY = () => Number((screen.getByRole('spinbutton', { name: /Center y/ }) as HTMLInputElement).value);
    const start = { ...node(GROUP_ID).pose };
    drag(canvas, [320, 240], [360, 270]);
    expect(node(GROUP_ID).pose.x - start.x).toBeCloseTo(40, 3);
    expect([centerX(), centerY()]).toEqual([360, 270]);
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(node(GROUP_ID).pose).toEqual(start);
    expect([centerX(), centerY()]).toEqual([320, 240]);
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect([centerX(), centerY()]).toEqual([360, 270]);
  });

  it("keeps a dragged group's fractional center when another field changes in the panel", async () => {
    const canvas = await mount();
    drag(canvas, [320, 240], [360.4, 270.4]);
    const dragged = { ...node(GROUP_ID).pose };
    const count = screen.getByRole('spinbutton', { name: /Count/ });
    fireEvent.change(count, { target: { value: String(Number((count as HTMLInputElement).value) + 1) } });
    fireEvent.blur(count);
    expect(node(GROUP_ID).pose.x).toBeCloseTo(dragged.x, 3);
    expect(node(GROUP_ID).pose.y).toBeCloseTo(dragged.y, 3);
  });

  it("keeps a group's fractional spacings and row angle when Count changes in the panel", async () => {
    await mount();
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Kind$/ })); });
    act(() => { fireEvent.click(screen.getByRole('option', { name: 'Wallpaper' })); });
    const fine = { spacing: 120.3, rowSpacing: 119.7, rowAngle: (90.3 * Math.PI) / 180 };
    act(() => { made.ctrl!.update(GROUP_ID as never, { spec: fine }); });
    const count = screen.getByRole('spinbutton', { name: /Count/ });
    const next = Number((count as HTMLInputElement).value) + 1;
    fireEvent.change(count, { target: { value: String(next) } });
    fireEvent.blur(count);
    expect(node(GROUP_ID).data.symmetry).toMatchObject({ ...fine, count: next });
  });

  it('picks a wallpaper group, its preset fields with it, in one Undo', async () => {
    await mount();
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Kind$/ })); });
    act(() => { fireEvent.click(screen.getByRole('option', { name: 'Wallpaper' })); });
    expect(node(GROUP_ID).data.symmetry).toMatchObject({ kind: 'wallpaper' });
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(node(GROUP_ID).data.symmetry).toMatchObject({ kind: 'kaleidoscope' });
    expect(screen.getByRole('button', { name: /Kind$/ })).toHaveTextContent('Kaleidoscope');
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
  });

  it('names the wallpaper group the scene holds, after an undo and after an edit of its fields', async () => {
    await mount();
    // Not the field's reset button, which shows once it is off its default.
    const pattern = () => screen.getByRole('button', { name: /^(?!Reset ).*Wallpaper group$/ });
    const pick = (name: string) => {
      act(() => { fireEvent.click(pattern()); });
      act(() => { fireEvent.click(screen.getByRole('option', { name })); });
    };
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Kind$/ })); });
    act(() => { fireEvent.click(screen.getByRole('option', { name: 'Wallpaper' })); });
    expect(pattern()).toHaveTextContent('p4m');
    pick('p6m');
    expect(node(GROUP_ID).data.symmetry).toMatchObject({ rowAngle: Math.PI / 3 });
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(node(GROUP_ID).data.symmetry).toMatchObject({ rowAngle: Math.PI / 2 });
    expect(pattern()).toHaveTextContent('p4m');
    const rowSpacing = screen.getByRole('spinbutton', { name: /Row spacing/ });
    fireEvent.change(rowSpacing, { target: { value: '200' } });
    fireEvent.blur(rowSpacing);
    expect(pattern()).toHaveTextContent('Custom');
    pick('p4m');
    expect(node(GROUP_ID).data.symmetry).toMatchObject({ rowSpacing: 120 });
    expect(pattern()).toHaveTextContent('p4m');
  });

  it('takes back a canvas edit in one Undo', async () => {
    const canvas = await mount();
    const before = JSON.stringify(node(PETAL_ID).data.path!.coords);
    drag(canvas, [435, 275], [470, 300]);
    expect(JSON.stringify(node(PETAL_ID).data.path!.coords)).not.toBe(before);
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(JSON.stringify(node(PETAL_ID).data.path!.coords)).toBe(before);
  });
});
