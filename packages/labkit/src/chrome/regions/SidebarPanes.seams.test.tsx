import { act, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { setOwn } from '@weasel-js/registry';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { RegionContribution, SidebarSection, TrialChromeContext } from '../types';
import { SidebarPanes } from './SidebarPanes';

const VIEWPORT = { w: 300, h: 600 };
const STEP = 8;

/** One stack to try every seam of. */
interface Case {
  name: string;
  /** `f` fills, `F` folded, `r` draws itself, `o` an ordinary open section. */
  panes: string;
  heights: Record<string, number>;
  controlled: boolean;
}

const CASES: Case[] = [
  { name: 'implicit filler', panes: 'ooo', heights: { p0: 150, p1: 150 }, controlled: true },
  { name: 'explicit filler first', panes: 'foo', heights: { p1: 150, p2: 120 }, controlled: true },
  {
    name: 'explicit filler mid-stack',
    panes: 'ofo',
    heights: { p0: 150, p2: 150 },
    controlled: false,
  },
  { name: 'filler above a folded section', panes: 'ofF', heights: { p0: 150 }, controlled: true },
  { name: 'folded between', panes: 'oFfo', heights: { p0: 150, p3: 150 }, controlled: false },
  { name: 'a custom pane first', panes: 'rof', heights: { p0: 120, p1: 150 }, controlled: true },
  { name: 'uncontrolled, nothing sized', panes: 'oof', heights: {}, controlled: false },
];

const idOf = (i: number) => `p${i}`;

function contributionsOf(panes: string): RegionContribution<TrialChromeContext>[] {
  return [...panes].map((kind, i): RegionContribution<TrialChromeContext> => {
    const id = idOf(i);
    if (kind === 'r') return { id, region: 'sidebar', render: () => <p>{id} body</p> };
    const item: SidebarSection = {
      title: id,
      body: `${id} body`,
      ...(kind === 'f' ? { fill: true } : {}),
    };
    return { id, region: 'sidebar', item };
  });
}

function foldsOf(panes: string): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  [...panes].forEach((kind, i) => {
    if (kind === 'F') out[idOf(i)] = true;
  });
  return out;
}

function Owner({ c, report }: { c: Case; report: (id: string, h: number) => void }) {
  const [heights, setHeights] = useState(c.heights);
  const [folds, setFolds] = useState(() => foldsOf(c.panes));
  const ctx = {
    collapsedSections: folds,
    setSectionCollapsed: (id: string, v: boolean) =>
      setFolds((prev) => {
        const next = { ...prev };
        setOwn(next, id, v);
        return next;
      }),
  } as unknown as TrialChromeContext;
  return (
    <SidebarPanes
      contributions={contributionsOf(c.panes)}
      ctx={ctx}
      viewport={VIEWPORT}
      {...(c.controlled
        ? {
            heights,
            onHeightChange: (id: string, h: number) => {
              report(id, h);
              setHeights((prev) => {
                const next = { ...prev };
                setOwn(next, id, h);
                return next;
              });
            },
          }
        : // Uncontrolled, the stack keeps its own heights, starting from none.
          { onHeightChange: report })}
    />
  );
}

/** Each pane's laid-out height, and whether it is folded. */
function snapshot(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLElement>('.windease-panel')].map((panel) => ({
    h: Number.parseFloat((panel.parentElement as HTMLElement).style.height),
    folded: panel.querySelector('[aria-expanded="false"]') !== null,
  }));
}

const seamAt = (heights: readonly { h: number }[], i: number) =>
  heights.slice(0, i + 1).reduce((sum, p) => sum + p.h, 0);

describe('a SidebarPanes seam', () => {
  for (const c of CASES) {
    for (const key of ['ArrowDown', 'ArrowUp'] as const) {
      it(`moves as asked and changes only what it concerns: ${c.name}, ${key}`, async () => {
        const count = c.panes.length;
        for (let i = 0; i < count - 1; i++) {
          const report = vi.fn();
          const { container, unmount } = await renderSettled(<Owner c={c} report={report} />);
          const seams = screen.getAllByRole('separator');
          const seam = seams[i] as HTMLElement;
          const before = snapshot(container);
          const fillerAt = [...c.panes].indexOf('f');
          await act(async () => {
            seam.focus();
            seam.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
          });
          const after = snapshot(container);
          const moved = seamAt(after, i) - seamAt(before, i);
          const label = `${c.name}: seam ${i} ${key}`;
          // Opening a folded pane takes it to an open pane's floor at once, wherever the seam was dragged.
          const unfolded = [i, i + 1].some((j) => before[j]?.folded !== after[j]?.folded);
          if (seam.getAttribute('aria-disabled') !== 'true' && moved !== 0 && !unfolded) {
            expect(moved, label).toBeCloseTo(key === 'ArrowDown' ? STEP : -STEP, 0);
          }
          after.forEach((p, j) => {
            if (j === i || j === i + 1 || j === fillerAt) return;
            expect(p.folded, `${label}: pane ${j} fold`).toBe(before[j]?.folded);
            // The filler's own seam takes what it gives up from the panes below it; the strip may share a shrink out.
            if (i === fillerAt && j > i) return;
            if (fillerAt === -1 && j === count - 1) return;
            expect(p.h, `${label}: pane ${j} height`).toBeCloseTo(before[j]?.h ?? Number.NaN, 0);
          });
          unmount();
        }
      });
    }
  }

  it('moves the seam after an explicit filler both ways, by resizing the pane below', async () => {
    const c: Case = { name: '', panes: 'foo', heights: { p1: 150, p2: 120 }, controlled: true };
    for (const key of ['ArrowDown', 'ArrowUp'] as const) {
      const report = vi.fn();
      const { container, unmount } = await renderSettled(<Owner c={c} report={report} />);
      const before = snapshot(container);
      const seam = screen.getAllByRole('separator')[0] as HTMLElement;
      await act(async () => {
        seam.focus();
        seam.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      });
      const after = snapshot(container);
      const step = key === 'ArrowDown' ? STEP : -STEP;
      const [a0, b0, c0] = before.map((p) => p.h) as [number, number, number];
      const [a1, b1, c1] = after.map((p) => p.h) as [number, number, number];
      expect(a1).toBeCloseTo(a0 + step, 0);
      // A shrink the strip shares out between the panes after the seam; a growth goes to the one directly below.
      expect(b1 + c1).toBeCloseTo(b0 + c0 - step, 0);
      if (step < 0) {
        expect(b1).toBeCloseTo(b0 - step, 0);
        expect(c1).toBeCloseTo(c0, 0);
      }
      expect(report).toHaveBeenCalledWith('p1', expect.closeTo(b1, 0));
      unmount();
    }
  });

  it('leaves a folded section folded when the seam above the filler before it moves', async () => {
    const c: Case = { name: '', panes: 'ofF', heights: { p0: 150 }, controlled: true };
    const { container } = await renderSettled(<Owner c={c} report={() => {}} />);
    const seam = screen.getAllByRole('separator')[0] as HTMLElement;
    for (const key of ['ArrowDown', 'ArrowUp', 'ArrowDown'] as const) {
      await act(async () => {
        seam.focus();
        seam.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      });
    }
    expect(snapshot(container)[2]?.folded).toBe(true);
    expect(screen.queryByText('p2 body')).toBeNull();
  });

  it('resizes without a heights prop or a callback', async () => {
    const contributions = contributionsOf('oo');
    const ctx = {
      collapsedSections: {},
      setSectionCollapsed: () => {},
    } as unknown as TrialChromeContext;
    const { container } = await renderSettled(
      <SidebarPanes contributions={contributions} ctx={ctx} viewport={VIEWPORT} />,
    );
    const before = snapshot(container);
    const seam = screen.getByRole('separator');
    await act(async () => {
      seam.focus();
      seam.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(snapshot(container)[0]?.h).toBeCloseTo((before[0]?.h ?? 0) + STEP, 0);
  });

  it('keeps a custom pane’s seam-given height', async () => {
    const report = vi.fn();
    const c: Case = { name: '', panes: 'ro', heights: { p0: 120 }, controlled: true };
    const { container } = await renderSettled(<Owner c={c} report={report} />);
    expect(snapshot(container)[0]?.h).toBe(120);
    const seam = screen.getByRole('separator');
    await act(async () => {
      seam.focus();
      seam.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(report).toHaveBeenCalledWith('p0', 128);
    expect(snapshot(container)[0]?.h).toBe(128);
  });

  it('starts an unsized section at its content height, floored, beside a declared filler', async () => {
    const ctx = {
      collapsedSections: {},
      setSectionCollapsed: () => {},
    } as unknown as TrialChromeContext;
    const { container } = await renderSettled(
      <SidebarPanes contributions={contributionsOf('foo')} ctx={ctx} viewport={VIEWPORT} />,
    );
    // jsdom lays nothing out, so every content height reads 0 and floors at 96.
    const [a, b, c] = snapshot(container).map((p) => p.h);
    expect([b, c]).toEqual([96, 96]);
    expect(a).toBeGreaterThan(300);
  });

  it('keeps equal shares with no declared filler', async () => {
    const ctx = {
      collapsedSections: {},
      setSectionCollapsed: () => {},
    } as unknown as TrialChromeContext;
    const { container } = await renderSettled(
      <SidebarPanes contributions={contributionsOf('ooo')} ctx={ctx} viewport={VIEWPORT} />,
    );
    const [a, b, c] = snapshot(container).map((p) => p.h);
    expect(a).toBeCloseTo(b ?? 0, 0);
    expect(b).toBeCloseTo(c ?? 0, 0);
  });
});
