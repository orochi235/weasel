/** Which paths' anchors take a press: the selected ones, and the path being edited even when it is not selected itself
 *  — a hidden path edited through the effect that is. */
import { describe, expect, it, vi } from 'vitest';
import { pathFromD } from '@weasel-js/geom';
import type { ChromeState } from 'core/selection/chromeState';
import { drawnSegmentOutline } from 'interactions/actions/defaults/drawnSegments';
import { createPathAnchorAffordances, type AnchorState } from './pathAnchors';

/** A view at scale 1, for an affordance asked directly. */
const AT_ONE = { x: 0, y: 0, scale: { x: 1, y: 1 } };

const LINE = pathFromD('M0 0 L100 0');
const regionIds = (editingId: string | null, selection: string[]) => {
  const [, , anchors] = createPathAnchorAffordances(() => ({ editingId, getPose: (id) => (id === 'p' ? LINE : null) }));
  return anchors!.regions({ selection } as unknown as ChromeState, AT_ONE).map((r) => r.id);
};

describe('createPathAnchorAffordances', () => {
  it("offers a selected path's anchors", () => {
    expect(regionIds(null, ['p'])).toEqual(['p:anchor:0', 'p:anchor:1']);
  });

  it('offers the edited path\'s anchors though the selection holds the effect it is edited through', () => {
    expect(regionIds('p', ['fx'])).toEqual(['p:anchor:0', 'p:anchor:1']);
  });

  it('offers nothing for a path neither selected nor edited', () => {
    expect(regionIds(null, ['fx'])).toEqual([]);
  });

  it('records the path as the dep gave it at the press, not as carried into the camera', () => {
    const own = pathFromD('M0 0 L50 0');
    const [, , anchors] = createPathAnchorAffordances(() => ({
      editingId: 'p', getPose: () => own,
    }));
    const [region] = anchors!.regions({ selection: ['p'] } as unknown as ChromeState, AT_ONE);
    expect(region!.bind().initialScratch).toEqual({ targetId: 'p', anchorIndex: 0, part: 'anchor', pressedPath: own });
  });
});

describe('segments of a cornered path', () => {
  const round = { shape: 'round' as const, radius: 10 };
  const cornered = { ...pathFromD('M0 0 L100 0 L100 100'), corners: [null, round, null] };
  const outline = pathFromD('M0 50 L100 50');
  const pressed = (valid: boolean, drawn = outline) => {
    const [segments] = createPathAnchorAffordances(() => ({
      editingId: 'p', getPose: () => cornered, getOutline: () => drawn,
      getNode: () => ({ pose: cornered, data: { representation: { kind: 'form', valid } } }),
      extensions: [{
        id: 'form',
        representation: { kind: 'form', editPath: (path, form) => (form.valid ? path : null), store: () => null },
      }],
    }));
    const [region] = segments!.regions({ selection: ['p'] } as unknown as ChromeState, AT_ONE);
    return region!.shape.kind === 'outline' ? region!.shape.path : null;
  };

  it('presses the supplied outline with and without an active representation', () => {
    expect(pressed(true)).toBe(outline);
    expect(pressed(false)).toBe(outline);
    expect(pressed(false, cornered)).toEqual(drawnSegmentOutline(cornered));
  });
});

describe('extension parts', () => {
  const ext = { id: 'probe', parts: () => [{ x: 50, y: 0, hitKind: 'probe:0' }] };

  it('warns once, naming getNode, when extensions with parts come without it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // @ts-expect-error: extensions need getNode to answer their parts' target.
    const state: AnchorState = { editingId: 'p', getPose: () => LINE, extensions: [ext] };
    const [, parts] = createPathAnchorAffordances(() => state);
    parts!.regions({ selection: [] } as unknown as ChromeState, AT_ONE);
    parts!.regions({ selection: [] } as unknown as ChromeState, AT_ONE);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toContain('getNode');
    warn.mockRestore();
  });

  it('tells the parts how far the anchors above them take a press', () => {
    const parts = vi.fn(() => []);
    const [, affordance] = createPathAnchorAffordances(() => ({
      editingId: 'p', getPose: () => LINE, getNode: () => ({ pose: LINE, data: {} }), extensions: [{ id: 'probe', parts }],
    }), { hitRadius: 14 });
    affordance!.regions({ selection: [] } as unknown as ChromeState, AT_ONE);
    expect(parts).toHaveBeenCalledWith(expect.objectContaining({ anchorHitPx: 14, scale: AT_ONE.scale }));
  });

  it('offers the parts once getNode is given', () => {
    const [, parts] = createPathAnchorAffordances(() => ({
      editingId: 'p', getPose: () => LINE, getNode: () => ({ pose: LINE, data: {} }), extensions: [ext],
    }));
    expect(parts!.regions({ selection: [] } as unknown as ChromeState, AT_ONE).map((r) => r.id)).toEqual(['p:probe:0']);
  });
});
