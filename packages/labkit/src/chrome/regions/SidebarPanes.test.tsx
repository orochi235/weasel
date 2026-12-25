import { act, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { RegionContribution, SidebarSection, TrialChromeContext } from '../types';
import { SidebarPanes } from './SidebarPanes';

const ctx = {
  collapsedSections: {},
  setSectionCollapsed: () => {},
} as unknown as TrialChromeContext;

const contributions: RegionContribution<TrialChromeContext>[] = [
  { id: 'a', region: 'sidebar', item: { title: 'Vars', body: 'vars body' } },
  { id: 'b', region: 'sidebar', item: { title: 'Checks', body: 'checks body' } },
  { id: 'c', region: 'sidebar', item: { title: 'Notes', body: 'notes body' } },
];
const VIEWPORT = { w: 300, h: 600 };

/** Each section's pane height, read from the box windease lays it out in. */
function paneHeights(container: HTMLElement): number[] {
  return [...container.querySelectorAll<HTMLElement>('.windease-panel')].map((panel) =>
    Number.parseFloat((panel.parentElement as HTMLElement).style.height),
  );
}

describe('<SidebarPanes>', () => {
  it('draws every section with a seam after each but the last', async () => {
    const { container } = await renderSettled(
      <SidebarPanes contributions={contributions} ctx={ctx} viewport={VIEWPORT} />,
    );
    expect(screen.getByText('vars body')).toBeTruthy();
    expect(screen.getByText('notes body')).toBeTruthy();
    expect(container.querySelectorAll('[role="separator"]')).toHaveLength(2);
  });

  it('gives a section the height it was dragged to, and the last open one what is left', async () => {
    const { container } = await renderSettled(
      <SidebarPanes
        contributions={contributions}
        ctx={ctx}
        viewport={VIEWPORT}
        heights={{ a: 200, b: 150, c: 999 }}
      />,
    );
    const [a, b, c] = paneHeights(container);
    expect([a, b]).toEqual([200, 150]);
    expect(c).toBeGreaterThan(200);
    expect(c).toBeLessThan(260);
  });

  it('gives the spare height to an open section that fills, ahead of the last', async () => {
    const filling = contributions.map((c) =>
      c.id === 'a' ? { ...c, item: { ...(c.item as SidebarSection), fill: true } } : c,
    );
    const { container } = await renderSettled(
      <SidebarPanes
        contributions={filling}
        ctx={ctx}
        viewport={VIEWPORT}
        heights={{ a: 100, b: 150, c: 120 }}
      />,
    );
    const [a, b, c] = paneHeights(container);
    expect([b, c]).toEqual([150, 120]);
    expect(a).toBeGreaterThan(300);
  });

  it('holds a folded section to its bar and hands its height to the open ones', async () => {
    const folded = { ...ctx, collapsedSections: { c: true } } as TrialChromeContext;
    const { container } = await renderSettled(
      <SidebarPanes
        contributions={contributions}
        ctx={folded}
        viewport={VIEWPORT}
        heights={{ a: 200 }}
      />,
    );
    const [a, b, c] = paneHeights(container);
    expect(a).toBe(200);
    expect(c).toBe(32);
    expect(b).toBeGreaterThan(300);
    expect(screen.queryByText('notes body')).toBeNull();
  });

  it('reports a seam’s move as that section’s height', async () => {
    const onHeightChange = vi.fn();
    const { container } = await renderSettled(
      <SidebarPanes
        contributions={contributions}
        ctx={ctx}
        viewport={VIEWPORT}
        heights={{ a: 200 }}
        onHeightChange={onHeightChange}
      />,
    );
    const seam = container.querySelector('[role="separator"]') as HTMLElement;
    act(() => {
      seam.focus();
      seam.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(onHeightChange).toHaveBeenCalledWith('a', 208);
  });

  it('keeps both heights when two seams report before the next render', async () => {
    let held: Record<string, number> = {};
    function Owner() {
      const [heights, setHeights] = useState<Record<string, number>>({ a: 200 });
      held = heights;
      return (
        <SidebarPanes
          contributions={contributions}
          ctx={ctx}
          viewport={VIEWPORT}
          heights={heights}
          onHeightChange={(id, h) => setHeights((prev) => ({ ...prev, [id]: h }))}
        />
      );
    }
    await renderSettled(<Owner />);
    const [upper, lower] = screen.getAllByRole('separator');
    if (!upper || !lower) throw new Error('no seams');
    // One act, so neither report renders before the other is made.
    act(() => {
      upper.focus();
      upper.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      lower.focus();
      lower.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(held.a).toBe(208);
    expect(held.b).toEqual(expect.any(Number));
  });

  it('opens a folded section when the seam after it is dragged into the open one below', async () => {
    const setSectionCollapsed = vi.fn();
    const folded = {
      ...ctx,
      collapsedSections: { b: true },
      setSectionCollapsed,
    } as unknown as TrialChromeContext;
    const { container } = await renderSettled(
      <SidebarPanes
        contributions={contributions}
        ctx={folded}
        viewport={VIEWPORT}
        heights={{ a: 200 }}
      />,
    );
    const seam = screen.getByRole('separator', { name: 'resize Checks' });
    expect(seam.getAttribute('aria-disabled')).toBeNull();
    act(() => {
      seam.focus();
      seam.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(setSectionCollapsed).toHaveBeenCalledWith('b', false);
    expect(container.querySelectorAll('[role="separator"][aria-disabled="true"]')).toHaveLength(0);
  });

  it('opens the folded section after the only open one when that one’s seam is dragged', async () => {
    const setSectionCollapsed = vi.fn();
    const folded = {
      ...ctx,
      collapsedSections: { b: true, c: true },
      setSectionCollapsed,
    } as unknown as TrialChromeContext;
    await renderSettled(
      <SidebarPanes contributions={contributions} ctx={folded} viewport={VIEWPORT} />,
    );
    const seam = screen.getByRole('separator', { name: 'resize Vars' });
    act(() => {
      seam.focus();
      seam.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    });
    expect(setSectionCollapsed).toHaveBeenCalledWith('b', false);
  });

  it('mounts a new section without updating the stack while it renders', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { rerender } = await renderSettled(
        <SidebarPanes contributions={contributions.slice(0, 2)} ctx={ctx} viewport={VIEWPORT} />,
      );
      await act(async () => {
        rerender(<SidebarPanes contributions={contributions} ctx={ctx} viewport={VIEWPORT} />);
      });
      expect(screen.getByText('notes body')).toBeTruthy();
      expect(error.mock.calls.map((c) => String(c[0]))).not.toContainEqual(
        expect.stringContaining('while rendering a different component'),
      );
    } finally {
      error.mockRestore();
    }
  });
});
