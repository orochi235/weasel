import { describe, it, expect, vi } from 'vitest';
import { createModeDecorations, createModeRegistry, type ModeDefinition } from '@weasel-js/modes';
import { createModeDecorationLayer, createWorkspaceTintLayer } from './modeLayers';
import type { View } from 'core/viewport/view';

const MODES: readonly ModeDefinition[] = [
  { id: 'plain', kind: 'soft', allows: [], scoping: false },
  { id: 'wash', kind: 'soft', allows: [], scoping: false, workspace: { tint: '#ff0000', intensity: 0.5 } },
  { id: 'rise', kind: 'soft', allows: [], scoping: false, workspace: { tint: '#00ff00', gradient: 'bottom-up' } },
  { id: 'fall', kind: 'soft', allows: [], scoping: false, workspace: { tint: '#0000ff', gradient: 'top-down', intensity: 0.3 } },
];

const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 200, height: 100, dpr: 1 };

type Cmd = { kind: string; path: { x: number; y: number; width: number; height: number }; fill: Record<string, unknown> };
const draw = (layer: ReturnType<typeof createWorkspaceTintLayer>, view = VIEW) => layer.draw(undefined, view, DIMS) as unknown as Cmd[];

describe('createWorkspaceTintLayer', () => {
  it('paints nothing in a mode with no workspace tint', () => {
    const registry = createModeRegistry({ modes: MODES, initial: 'plain' });
    expect(draw(createWorkspaceTintLayer({ registry }))).toEqual([]);
  });

  it('washes the whole viewport in a solid tint at the mode intensity', () => {
    const registry = createModeRegistry({ modes: MODES, initial: 'wash' });
    const [cmd, ...rest] = draw(createWorkspaceTintLayer({ registry }));
    expect(rest).toEqual([]);
    expect(cmd!.path).toMatchObject({ x: 0, y: 0, width: 200, height: 100 });
    expect(cmd!.fill).toMatchObject({ paint: { kind: 'solid', color: '#ff0000', opacity: 0.5 } });
  });

  it('fades by the declared gradient direction, defaulting intensity to 0.12', () => {
    const registry = createModeRegistry({ modes: MODES, initial: 'rise' });
    const layer = createWorkspaceTintLayer({ registry });
    const [rise] = draw(layer);
    expect(rise!.fill).toMatchObject({ paint: { kind: 'linear-gradient', from: { x: 0, y: 100 }, to: { x: 0, y: 0 }, opacity: 0.12 } });

    registry.setMode('fall');
    const [fall] = draw(layer);
    expect(fall!.fill).toMatchObject({ paint: { from: { x: 0, y: 0 }, to: { x: 0, y: 100 }, opacity: 0.3 } });
  });

  it('paints the fallback visual in a mode with no tint, and the mode\'s own over it', () => {
    const registry = createModeRegistry({ modes: MODES, initial: 'plain' });
    let on = true;
    const layer = createWorkspaceTintLayer({ registry, fallback: { visual: () => (on ? { tint: '#8b5cf6', intensity: 0.2 } : null), subscribe: () => () => {} } });
    expect(draw(layer)[0]!.fill).toMatchObject({ paint: { kind: 'solid', color: '#8b5cf6', opacity: 0.2 } });
    registry.setMode('wash');
    expect(draw(layer)[0]!.fill).toMatchObject({ paint: { color: '#ff0000' } });
    registry.setMode('plain');
    on = false;
    expect(draw(layer)).toEqual([]);
  });

  it.each(['transparent', 'rgba(0, 0, 0, 0)'])('keeps the fallback hidden for %s', (tint) => {
    const mode: ModeDefinition = { id: 'clear', kind: 'soft', allows: [], scoping: false, workspace: { tint } };
    const registry = createModeRegistry({ modes: [...MODES, mode], initial: mode.id });
    const layer = createWorkspaceTintLayer({
      registry, fallback: { visual: () => ({ tint: '#8b5cf6' }), subscribe: () => () => {} },
    });
    const commands = draw(layer);
    if (tint === 'transparent') expect(commands).toEqual([]);
    else expect(commands[0]?.fill).toMatchObject({ paint: { color: tint } });
  });

  it('repaints on the fallback\'s changes as well as the registry\'s', () => {
    const registry = createModeRegistry({ modes: MODES, initial: 'plain' });
    const offFallback = vi.fn();
    const subscribe = vi.fn(() => offFallback);
    const layer = createWorkspaceTintLayer({ registry, fallback: { visual: () => null, subscribe } });
    const repaint = vi.fn();
    const off = layer.subscribe!(repaint);
    expect(subscribe).toHaveBeenCalledWith(repaint);
    registry.setMode('wash');
    expect(repaint).toHaveBeenCalled();
    off();
    expect(offFallback).toHaveBeenCalled();
  });

  it('lets the caller override every mode intensity', () => {
    const registry = createModeRegistry({ modes: MODES, initial: 'wash' });
    const [cmd] = draw(createWorkspaceTintLayer({ registry, intensity: 0.4 }));
    expect(cmd!.fill).toMatchObject({ paint: { opacity: 0.4 } });
  });

  it('leaves the page uncovered, tinting the four strips around it', () => {
    const registry = createModeRegistry({ modes: MODES, initial: 'rise' });
    const layer = createWorkspaceTintLayer({ registry, page: () => ({ x: 50, y: 20, width: 100, height: 60 }) });
    const rects = draw(layer).map((c) => c.path);
    expect(rects).toEqual([
      { kind: 'rect', x: 0, y: 0, width: 200, height: 20 },
      { kind: 'rect', x: 0, y: 80, width: 200, height: 20 },
      { kind: 'rect', x: 0, y: 20, width: 50, height: 60 },
      { kind: 'rect', x: 150, y: 20, width: 50, height: 60 },
    ]);
  });

  it('projects the page through the view', () => {
    const registry = createModeRegistry({ modes: MODES, initial: 'wash' });
    const layer = createWorkspaceTintLayer({ registry, page: () => ({ x: 0, y: 0, width: 50, height: 25 }) });
    const zoomed: View = { x: 0, y: 0, scale: { x: 2, y: 2 } };
    const rects = draw(layer, zoomed).map((c) => c.path);
    expect(rects[0]).toMatchObject({ x: 0, y: 50, width: 200, height: 50 });
  });

  it('cuts the page out exactly when it sits far from the origin', () => {
    const registry = createModeRegistry({ modes: MODES, initial: 'wash' });
    const far = 1e12;
    const layer = createWorkspaceTintLayer({ registry, page: () => ({ x: far + 0.03, y: far + 0.07, width: 0.1, height: 0.02 }) });
    const rects = draw(layer, { x: far, y: far, scale: { x: 1e3, y: 1e3 } }).map((c) => c.path);
    const left = (far + 0.03 - far) * 1e3;
    const top = (far + 0.07 - far) * 1e3;
    expect(rects[0]!.height).toBe(top);
    expect(rects[2]!.width).toBe(left);
  });

  it('washes the whole viewport when the page is scrolled out of it', () => {
    const registry = createModeRegistry({ modes: MODES, initial: 'wash' });
    const layer = createWorkspaceTintLayer({ registry, page: () => ({ x: 500, y: 500, width: 10, height: 10 }) });
    const cmds = draw(layer);
    expect(cmds).toHaveLength(1);
    expect(cmds[0]!.path).toMatchObject({ x: 0, y: 0, width: 200, height: 100 });
  });

  it('keeps the mode\'s gradient when the page is scrolled out of the viewport', () => {
    const registry = createModeRegistry({ modes: MODES, initial: 'rise' });
    const off = createWorkspaceTintLayer({ registry, page: () => ({ x: 500, y: 500, width: 10, height: 10 }) });
    const none = createWorkspaceTintLayer({ registry });
    expect(draw(off)).toEqual(draw(none));
  });

  describe('over several pages', () => {
    const SHOWN = { x: 50, y: 20, width: 40, height: 60 };
    const OTHER = { x: 120, y: 20, width: 40, height: 60 };
    type Box = { x: number; y: number; width: number; height: number };
    const area = (rects: readonly Box[]) => rects.reduce((sum, r) => sum + r.width * r.height, 0);
    const overlaps = (a: Box, b: Box) =>
      Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x) && Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y);
    const layerFor = (mode: string, pages: readonly Box[], page: Box = SHOWN) =>
      createWorkspaceTintLayer({ registry: createModeRegistry({ modes: MODES, initial: mode }), page: () => page, pages: () => pages });

    it.each(['wash', 'rise'])('leaves every visible page uncovered, in a %s tint', (mode) => {
      const rects = draw(layerFor(mode, [SHOWN, OTHER])).map((c) => c.path);
      for (const r of rects) expect(overlaps(r, SHOWN) || overlaps(r, OTHER)).toBe(false);
      expect(area(rects)).toBe(200 * 100 - 2 * 40 * 60);
    });

    it('keeps each cut strip fading toward the shown page', () => {
      const cmds = draw(layerFor('rise', [SHOWN, OTHER]));
      const right = cmds.filter((c) => c.path.x >= 90 && c.path.y >= 20 && c.path.y + c.path.height <= 80);
      expect(right.length).toBeGreaterThan(1);
      for (const c of right) expect(c.fill).toMatchObject({ paint: { from: { x: 200, y: 0 }, to: { x: 90, y: 0 } } });
    });

    it('paints one page exactly as it does with no page list', () => {
      const one = createWorkspaceTintLayer({ registry: createModeRegistry({ modes: MODES, initial: 'rise' }), page: () => SHOWN });
      expect(draw(layerFor('rise', [SHOWN]))).toEqual(draw(one));
    });

    it('leaves another page uncovered with the shown one scrolled out of view', () => {
      const rects = draw(layerFor('wash', [OTHER], { x: 500, y: 500, width: 10, height: 10 })).map((c) => c.path);
      for (const r of rects) expect(overlaps(r, OTHER)).toBe(false);
      expect(area(rects)).toBe(200 * 100 - 40 * 60);
    });

    it('cuts overlapping pages out once, painting no part twice', () => {
      const overlapping = { x: 70, y: 40, width: 60, height: 50 };
      const rects = draw(layerFor('wash', [SHOWN, overlapping])).map((c) => c.path);
      for (const r of rects) expect(overlaps(r, SHOWN) || overlaps(r, overlapping)).toBe(false);
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(overlaps(rects[i]!, rects[j]!)).toBe(false);
      const union = 40 * 60 + 60 * 50 - 20 * 40;
      expect(area(rects)).toBe(200 * 100 - union);
    });
  });

  it('is a screen-space layer that follows the registry', () => {
    const registry = createModeRegistry({ modes: MODES, initial: 'plain' });
    const layer = createWorkspaceTintLayer({ registry });
    expect(layer.space).toBe('screen');
    const listener = vi.fn();
    const off = layer.subscribe!(listener);
    registry.setMode('wash');
    expect(listener).toHaveBeenCalledOnce();
    off();
  });
});

describe('createModeDecorationLayer', () => {
  it("draws the active mode's decorations and follows the decoration registry", () => {
    const registry = createModeRegistry({ modes: MODES, initial: 'plain' });
    const decorations = createModeDecorations({ registry });
    const cmd = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 } };
    decorations.register('wash', () => [cmd]);
    const layer = createModeDecorationLayer(decorations);
    expect(layer.draw(undefined, VIEW, DIMS)).toEqual([]);

    const listener = vi.fn();
    layer.subscribe!(listener);
    registry.setMode('wash');
    expect(listener).toHaveBeenCalledOnce();
    expect(layer.draw(undefined, VIEW, DIMS)).toEqual([cmd]);
  });
});
