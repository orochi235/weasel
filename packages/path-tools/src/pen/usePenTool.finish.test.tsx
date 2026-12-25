import { describe, it, expect, vi } from 'vitest';
import { pathFromD, pathToAnchors, type PolygonPath } from '@weasel-js/geom';
import { ActionDisabledReason } from '@weasel-js/routing';
import { setup } from './testing/penHarness';

// The real layer, recorded: the pen keeps its state to itself, and the one
// place it hands that object out is to the preview layer that paints from it.
vi.mock('./penPreviewLayer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./penPreviewLayer')>();
  return { ...actual, createPenPreviewLayer: vi.fn(actual.createPenPreviewLayer) };
});

describe('usePenTool', () => {
  it('clicking first anchor (≥3 anchors) closes the subpath and auto-commits (default)', () => {
    const p = setup({ closeHitRadius: 8 });
    p.click(0, 0); p.click(100, 0); p.click(100, 100);
    p.click(1, 1); // within the close-hit radius of the first anchor
    expect(p.adapter.added.map((a) => a.closed)).toEqual([true]);
    expect(p.adapter.addNode).toHaveBeenCalledTimes(1);
    expect(p.scratch.current).toBeNull();
    expect(p.scratch.finishedSubpaths).toEqual([]);
  });

  it('the close-hit radius is measured in screen px, so it shrinks as you zoom in', () => {
    // radius = closeHitRadius / meanScale(view.scale) — the `view` dep is
    // what the action reads for it.
    const p = setup({ closeHitRadius: 8, scale: 4 });
    p.click(0, 0); p.click(100, 0); p.click(100, 100);
    // 3 world px away: inside 8px at scale 1, outside the 2px at scale 4.
    p.click(3, 0);
    expect(p.adapter.addNode).not.toHaveBeenCalled();
    expect(p.scratch.current!.anchors).toHaveLength(4);
  });

  it.each([1, 4])('closes onto the first anchor though the last is within its close radius, at %dx', (scale) => {
    const p = setup({ closeHitRadius: 8, scale });
    p.click(0, 0); p.click(40, 20); p.click(0, 6);
    p.click(0, 0);
    expect(p.adapter.added.map((a) => a.closed)).toEqual([true]);
    expect(pathToAnchors(p.adapter.added[0].path).anchors[0].map((a) => [a.x, a.y])).toEqual([[0, 0], [40, 20], [0, 6]]);
  });

  it('autoCommitOnClose: false → close-on-first-anchor parks the subpath in scratch', () => {
    const p = setup({ closeHitRadius: 8, autoCommitOnClose: false });
    p.click(0, 0); p.click(100, 0); p.click(100, 100);
    p.click(1, 1);
    expect(p.scratch.current).toBeNull();
    expect(p.scratch.finishedSubpaths.length).toBe(1);
    expect(p.scratch.finishedSubpaths[0].closed).toBe(true);
    expect(p.scratch.finishedSubpaths[0].anchors.length).toBe(3);
    expect(p.adapter.addNode).not.toHaveBeenCalled();
  });

  it('clicking first anchor with <3 anchors → appends instead of closing (degenerate)', () => {
    const p = setup();
    p.click(0, 0); p.click(50, 0);
    p.click(1, 1);
    expect(p.scratch.current).not.toBeNull();
    expect(p.scratch.finishedSubpaths.length).toBe(0);
    expect(p.scratch.current!.anchors.length).toBe(3);
  });

  it('Enter in Drawing → open-finishes, commits, auto-selects, returns to Idle', () => {
    const p = setup();
    p.click(0, 0); p.click(100, 0); p.click(100, 100);
    expect(p.enter()).toBe(true);
    expect(p.adapter.added.map((a) => a.closed)).toEqual([false]);
    expect(p.adapter.addNode).toHaveBeenCalledTimes(1);
    expect(p.adapter.setSelection).toHaveBeenCalledWith([p.adapter.ids[0]]);
    expect(p.scratch.current).toBeNull();
    expect(p.scratch.finishedSubpaths).toEqual([]);
  });

  it('Enter in BetweenSubpaths → commits, returns to Idle', () => {
    const p = setup({ autoCommitOnClose: false });
    p.click(0, 0); p.click(100, 0); p.click(100, 100);
    p.click(1, 1);
    expect(p.scratch.current).toBeNull();
    expect(p.scratch.finishedSubpaths.length).toBe(1);
    p.enter();
    expect(p.adapter.added.map((a) => a.closed)).toEqual([true]);
    expect(p.adapter.addNode).toHaveBeenCalledTimes(1);
  });

  it('Enter with nothing drawn declines, so the key falls through', () => {
    const p = setup();
    expect(p.enter()).toBe(false);
    expect(p.actionOf('pen.finish').enabled?.()).toBe(ActionDisabledReason.NotApplicable);
  });

  it('Esc → discards everything', () => {
    const p = setup();
    p.click(0, 0); p.click(50, 0);
    expect(p.escape()).toBe(true);
    expect(p.scratch.current).toBeNull();
    expect(p.scratch.finishedSubpaths).toEqual([]);
    expect(p.adapter.addNode).not.toHaveBeenCalled();
  });

  it('Esc with nothing drawn declines, keeping the escape ladder intact', () => {
    // An idle pen must not swallow Escape: the ambient `escape` action goes
    // on to clear the selection / return to the default tool.
    const p = setup();
    expect(p.escape()).toBe(false);
    expect(p.actionOf('pen.cancel').enabled?.()).toBe(ActionDisabledReason.NotApplicable);
  });

  it('tool-switch (onDeactivate) discards in-progress path regardless of anchor count', () => {
    // Mirrors the Escape contract: an in-progress path is by definition
    // incomplete (the user didn't close-on-first / ⌘-click / press Enter).
    // Switching tools must NOT auto-commit a stub polyline.
    const p = setup();
    p.click(0, 0); p.click(50, 0); p.click(100, 0);
    p.deactivate();
    expect(p.adapter.addNode).not.toHaveBeenCalled();
    expect(p.scratch.current).toBeNull();
    expect(p.scratch.finishedSubpaths).toEqual([]);
  });

  it('autoSelect: false → addNode called but setSelection not called', () => {
    const p = setup({ autoSelect: false });
    p.click(0, 0); p.click(100, 0); p.click(50, 80);
    p.enter();
    expect(p.adapter.addNode).toHaveBeenCalled();
    expect(p.adapter.setSelection).not.toHaveBeenCalled();
  });

  describe('⌘-click open-finish', () => {
    it('⌘-click after ≥2 anchors commits the path open and clears it', () => {
      const p = setup();
      p.click(0, 0); p.click(50, 0); p.click(50, 50);
      expect(p.modClick(200, 200)).toBe(true);
      expect(p.adapter.addNode).toHaveBeenCalledTimes(1);
      expect(p.scratch.current).toBeNull();
      expect(p.adapter.added.at(-1)!.closed).toBe(false);
    });

    it('⌘-click with <2 anchors declines, so the click falls through to anchor placement', () => {
      // The plain-click binding also takes the platform modifier, ranked below the ⌘-click
      // one; declining is what lets the dispatcher try it.
      const p = setup();
      const click = (p.tool.bindings ?? []).find((b) => b.actionId === 'pen.placeAnchor');
      expect(click?.spec.mods).toMatchObject({ mod: 'optional' });
      p.click(0, 0);
      expect(p.modClick(50, 50)).toBe(false);
      expect(p.adapter.addNode).not.toHaveBeenCalled();
      p.click(50, 50); // the fall-through
      expect(p.scratch.current!.anchors).toHaveLength(2);
    });

    it('the binding uses `mod`, which is meta on mac and ctrl elsewhere', () => {
      // The retired route grammar's modifier matcher accepted meta OR ctrl on
      // every platform, so ⌘-click's route also fired on Ctrl-click on mac —
      // where Ctrl-click is the context menu.
      const { tool } = setup();
      const modClick = (tool.bindings ?? []).find((b) => b.actionId === 'pen.finishOpen' && b.spec.kind === 'click');
      expect(modClick?.spec.mods).toMatchObject({ mod: true });
      expect(modClick?.spec.mods).not.toHaveProperty('ctrl');
      expect(modClick?.spec.mods).not.toHaveProperty('meta');
    });
  });

  describe('double-click open-finish', () => {
    it('double-clicking the last anchor commits the path open, without a duplicate anchor', () => {
      // `doubleclick` is synthesized AFTER both clicks, so the second click
      // has already placed an anchor on top of the first's. The action drops
      // that duplicate before committing — net effect matches the pen's old
      // private 300ms detector, using the dispatcher's single definition of
      // a double click instead of a fourth one.
      const p = setup();
      p.click(0, 0);
      p.doubleClick(50, 0);
      expect(p.adapter.addNode).toHaveBeenCalledTimes(1);
      expect(p.adapter.added[0].closed).toBe(false);
      expect(p.scratch.current).toBeNull();
      // Two anchors survive: (0,0) and the first of the double-click pair.
      expect(p.adapter.added[0].path.commands).toHaveLength(2);
    });

    it('drops exactly one anchor, wherever the double-click lands', () => {
      // The dropped anchor is by construction the one the second click just
      // appended, so there is no position test to get wrong — the pen's old
      // detector needed one only because it had to decide, mid-click,
      // whether a double-click was happening at all.
      const p = setup();
      p.click(0, 0); p.click(50, 0);
      p.doubleClick(500, 500);
      // (0,0), (50,0) and ONE anchor at (500,500) survive.
      expect(p.adapter.added[0].path.commands).toHaveLength(3);
    });

    it('a double-click that closes the subpath keeps every anchor', () => {
      // The second click landed on the first anchor and closed the path, so
      // the anchors already moved to `finishedSubpaths` — there is nothing
      // for the double click to undo.
      const p = setup({ closeHitRadius: 8, autoCommitOnClose: false });
      p.click(0, 0); p.click(100, 0); p.click(100, 100);
      p.doubleClick(1, 1);
      expect(p.scratch.finishedSubpaths.length + (p.scratch.current ? 1 : 0)).toBe(0);
      expect(p.adapter.added[0].closed).toBe(true);
      expect(p.adapter.added[0].path.commands).toHaveLength(4); // M L L Z
    });

    it('a double-click on the first anchor closes and commits, starting no new path', () => {
      // Its first click closes and commits the path; its second lands on
      // the same spot as a fresh path's first anchor, which the double click takes back.
      const p = setup({ closeHitRadius: 8 });
      p.click(0, 0); p.click(100, 0); p.click(100, 100);
      p.doubleClick(1, 1);
      expect(p.adapter.added.map((a) => a.closed)).toEqual([true]);
      expect(p.scratch.current).toBeNull();
      expect(p.scratch.finishedSubpaths).toEqual([]);
    });

    it('a double-click on the anchor already last keeps the anchors drawn', () => {
      const p = setup();
      p.click(0, 0); p.click(100, 0);
      p.doubleClick(100, 0);
      expect(pathToAnchors(p.adapter.added[0].path).anchors[0].map((a) => [a.x, a.y])).toEqual([[0, 0], [100, 0]]);
      expect(p.adapter.added[0].closed).toBe(false);
    });

    it.each([
      [3, [[0, 0], [100, 0]]],
      [5, [[0, 0], [100, 0], [105, 0]]],
    ])('a double-click %d px past the last anchor is on it only within the anchor dot (4 px), not the close reach', (dx, kept) => {
      const p = setup({ closeHitRadius: 8 });
      p.click(0, 0); p.click(100, 0);
      p.doubleClick(100 + dx, 0);
      expect(pathToAnchors(p.adapter.added[0].path).anchors[0].map((a) => [a.x, a.y])).toEqual(kept);
    });

    it('a double-click near the last anchor reads the anchor dot from targets.penAnchorRadiusPx', () => {
      const p = setup({ closeHitRadius: 8, kitSettings: { targets: { penAnchorRadiusPx: 6 } } });
      p.click(0, 0); p.click(100, 0);
      p.doubleClick(105, 0);
      expect(pathToAnchors(p.adapter.added[0].path).anchors[0].map((a) => [a.x, a.y])).toEqual([[0, 0], [100, 0]]);
    });

    it('a double-click on the first of two anchors finishes open rather than closing onto itself', () => {
      const p = setup({ closeHitRadius: 8 });
      p.click(0, 0); p.click(100, 0);
      p.doubleClick(0, 0);
      expect(p.adapter.added).toHaveLength(1);
      expect(p.adapter.added[0].closed).toBe(false);
      expect(pathToAnchors(p.adapter.added[0].path).anchors[0].map((a) => [a.x, a.y])).toEqual([[0, 0], [100, 0], [0, 0]]);
    });

    it('a double-click from idle commits nothing and leaves the pen idle', () => {
      const p = setup();
      p.doubleClick(10, 10);
      expect(p.adapter.addNode).not.toHaveBeenCalled();
      expect(p.scratch.current).toBeNull();
    });

    it('Enter on a single anchor commits nothing and leaves the pen idle', () => {
      const p = setup();
      p.click(0, 0);
      p.enter();
      expect(p.adapter.addNode).not.toHaveBeenCalled();
      expect(p.scratch.current).toBeNull();
    });

    it('Enter drops a lone trailing anchor from a compound path', () => {
      const p = setup({ autoCommitOnClose: false });
      p.click(0, 0); p.click(100, 0); p.click(100, 100); p.click(1, 1);
      p.click(300, 300);
      p.enter();
      expect(p.adapter.addNode).toHaveBeenCalledTimes(1);
      expect(p.adapter.added[0].closed).toBe(true);
      expect(p.adapter.added[0].path.commands).toHaveLength(4);
    });

    it('a compound of a closed and an open subpath commits closed, its open subpath unfilled', () => {
      const p = setup({ autoCommitOnClose: false });
      p.click(0, 0); p.click(100, 0); p.click(100, 100); p.click(1, 1);
      p.click(300, 0); p.click(400, 0);
      p.enter();
      expect(p.adapter.added[0].closed).toBe(true);
      expect(p.adapter.added[0].path.openFill).toBe('none');
      expect(pathToAnchors(p.adapter.added[0].path).closed).toEqual([true, false]);
    });

    it('declines with <2 anchors', () => {
      const p = setup();
      const action = p.actionOf('pen.finishOpen');
      expect(action.enabled?.()).toBe(ActionDisabledReason.NotApplicable);
      p.click(0, 0);
      expect(action.enabled?.()).toBe(ActionDisabledReason.NotApplicable);
    });
  });

  describe('a refused commit', () => {
    const refusing = { insert: { commit: vi.fn(() => null) }, operands: { get: () => [], set: () => {} } };

    it('Enter keeps the draft when the insert dep answers null', () => {
      const p = setup({ deps: refusing });
      p.click(0, 0); p.click(100, 0); p.click(100, 100);
      p.enter();
      expect(refusing.insert.commit).toHaveBeenCalled();
      expect(p.scratch.current!.anchors.map((a) => [a.x, a.y])).toEqual([[0, 0], [100, 0], [100, 100]]);
    });

    it('Enter keeps the draft with no insert dep at all', () => {
      const p = setup({ deps: { insert: undefined } });
      p.click(0, 0); p.click(100, 0);
      p.enter();
      expect(p.scratch.current!.anchors).toHaveLength(2);
    });

    it('a close refused keeps the closed subpath, which Enter retries and Escape discards', () => {
      const p = setup({ deps: refusing, closeHitRadius: 8 });
      p.click(0, 0); p.click(100, 0); p.click(100, 100);
      p.click(1, 1);
      expect(p.scratch.current).toBeNull();
      expect(p.scratch.finishedSubpaths.map((sp) => sp.closed)).toEqual([true]);
      expect(p.scratch.justClosed).toBeFalsy();
      const tries = refusing.insert.commit.mock.calls.length;
      p.enter();
      expect(refusing.insert.commit.mock.calls.length).toBe(tries + 1);
      expect(p.scratch.finishedSubpaths).toHaveLength(1);
      expect(p.escape()).toBe(true);
      expect(p.scratch.finishedSubpaths).toEqual([]);
    });

    it('a continuation the node cannot finish keeps the draft and commits nothing', () => {
      const p = setup({ paths: { n1: pathFromD('M 0 0 L 100 0') as PolygonPath } });
      p.editOps.mockImplementation(() => []);
      p.click(100, 0);
      p.click(200, 0);
      p.enter();
      expect(p.applyEdit).not.toHaveBeenCalled();
      expect(p.scratch.continuing).not.toBeNull();
      expect(p.scratch.current!.anchors.map((a) => [a.x, a.y])).toEqual([[0, 0], [100, 0], [200, 0]]);
    });

    it('a continuation that changed nothing still clears, though the node would refuse an edit', () => {
      const p = setup({ paths: { n1: pathFromD('M 0 0 L 100 0') as PolygonPath } });
      p.editOps.mockImplementation(() => []);
      p.click(100, 0);
      p.enter();
      expect(p.scratch.current).toBeNull();
      expect(p.scratch.continuing).toBeNull();
    });
  });
});
