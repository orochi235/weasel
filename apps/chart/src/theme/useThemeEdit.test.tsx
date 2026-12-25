import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { createScene, type RectPose } from '@weasel-js/core';
import { DIAGRAM_THEMES, applyDiagramTheme, diagramScene, setDiagramColor, withDiagramRegistry, type ThemePath } from '@weasel-js/diagram';
import type { ChartScene } from '../chartDocument';
import { chartThemeOf } from './themeCommands';
import { useThemeEdit } from './useThemeEdit';

afterEach(cleanup);

const paper = DIAGRAM_THEMES.paper!;
const DEFAULT_FILL = ['roles', 'default', 'fill'] as unknown as ThemePath;
const ACCENT_FILL = ['roles', 'accent', 'fill'] as unknown as ThemePath;
const colorOf = (scene: ChartScene, id: string, key: 'fill' | 'stroke') =>
  (scene.get(id as never)!.data as Record<string, { paint: { color: string } }>)[key]!.paint.color;

function setup() {
  const scene = createScene({
    systemLayers: [{ id: 'main' }],
    initial: diagramScene({ nodes: [{ id: 'a', lines: ['a'], style: 'accent' }, { id: 'b', lines: ['b'] }], edges: [] }, { theme: paper, layout: 'none' }) as never,
    registry: withDiagramRegistry<RectPose>(),
  }) as unknown as ChartScene;
  applyDiagramTheme(scene, paper);
  const depth = scene.historyIndex();
  const hook = renderHook(() => useThemeEdit(scene));
  return { scene, depth, hook };
}

describe('useThemeEdit', () => {
  it('applies a pending input on another path before a commit', () => {
    const { scene, hook } = setup();
    act(() => {
      hook.result.current.input(DEFAULT_FILL, '#ff0000');
      hook.result.current.commit(ACCENT_FILL, '#00ff00');
    });
    expect(chartThemeOf(scene).roles.default!.fill).toBe('#ff0000');
    expect(chartThemeOf(scene).roles.accent!.fill).toBe('#00ff00');
  });

  it('applies the pending value and ends the entry when unmounted mid-gesture', () => {
    const { scene, depth, hook } = setup();
    act(() => {
      hook.result.current.commit(DEFAULT_FILL, '#110000');
      hook.result.current.input(DEFAULT_FILL, '#220000');
    });
    hook.unmount();
    expect(chartThemeOf(scene).roles.default!.fill).toBe('#220000');
    const again = renderHook(() => useThemeEdit(scene));
    act(() => { again.result.current.input(DEFAULT_FILL, '#330000'); again.result.current.commit(DEFAULT_FILL, '#330000'); });
    expect(scene.historyIndex()).toBe(depth + 3);
    scene.undo();
    expect(chartThemeOf(scene).roles.default!.fill).toBe('#220000');
  });

  it('cancels only the gesture, keeping an edit committed during it', () => {
    const { scene, depth, hook } = setup();
    act(() => {
      hook.result.current.input(DEFAULT_FILL, '#ff0000');
      hook.result.current.input(ACCENT_FILL, '#00ff00');
    });
    const layer = scene.get('a' as never)!.layer;
    const added = scene.add({ kind: 'group', layer, pose: { x: 0, y: 0, width: 10, height: 10 }, data: null } as never);
    act(() => { hook.result.current.cancel(); });
    expect(chartThemeOf(scene).roles.default!.fill).toBe(paper.roles.default!.fill);
    expect(scene.get(added)).toBeDefined();
    expect(scene.historyIndex()).toBe(depth + 1);
    expect(scene.canRedo()).toBe(false);
    scene.undo();
    expect(scene.get(added)).toBeUndefined();
  });

  it('previews without writing the document or its history, and shows the previewed theme', () => {
    const { scene, depth, hook } = setup();
    act(() => { hook.result.current.input(DEFAULT_FILL, '#ff0000'); });
    expect(hook.result.current.theme.roles.default!.fill).toBe('#ff0000');
    expect(chartThemeOf(scene)).toBe(paper);
    expect(colorOf(scene, 'b', 'fill')).toBe(paper.roles.default!.fill);
    expect(scene.historyIndex()).toBe(depth);
    act(() => { hook.result.current.cancel(); });
    expect(hook.result.current.theme).toBe(paper);
  });

  it('keeps the redo stack a canceled preview found', () => {
    const { scene, hook } = setup();
    setDiagramColor(scene, ['b'], 'stroke', '#123456');
    scene.undo();
    act(() => {
      hook.result.current.input(DEFAULT_FILL, '#ff0000');
      hook.result.current.cancel();
    });
    expect(scene.canRedo()).toBe(true);
    scene.redo();
    expect(colorOf(scene, 'b', 'stroke')).toBe('#123456');
  });

  it('leaves nothing of a canceled preview to redo after an undo made during it', () => {
    const { scene, hook } = setup();
    setDiagramColor(scene, ['b'], 'stroke', '#123456');
    act(() => { hook.result.current.input(DEFAULT_FILL, '#ff0000'); });
    scene.undo();
    act(() => { hook.result.current.cancel(); });
    scene.redo();
    expect(colorOf(scene, 'b', 'stroke')).toBe('#123456');
    expect(scene.canRedo()).toBe(false);
    expect(chartThemeOf(scene)).toBe(paper);
    expect(colorOf(scene, 'b', 'fill')).toBe(paper.roles.default!.fill);
  });

  it('keeps a shape edit made during a canceled preview, and none of the preview with it', () => {
    const { scene, hook } = setup();
    act(() => { hook.result.current.input(DEFAULT_FILL, '#ff0000'); });
    setDiagramColor(scene, ['b'], 'stroke', '#123456');
    act(() => { hook.result.current.cancel(); });
    expect(colorOf(scene, 'b', 'stroke')).toBe('#123456');
    expect(colorOf(scene, 'b', 'fill')).toBe(paper.roles.default!.fill);
  });

  it('commits a previewed gesture as one undo entry', () => {
    const { scene, depth, hook } = setup();
    act(() => {
      hook.result.current.input(DEFAULT_FILL, '#ff0000');
      hook.result.current.input(DEFAULT_FILL, '#ee0000');
      hook.result.current.commit(DEFAULT_FILL, '#dd0000');
    });
    expect(colorOf(scene, 'b', 'fill')).toBe('#dd0000');
    expect(scene.historyIndex()).toBe(depth + 1);
    scene.undo();
    expect(chartThemeOf(scene)).toBe(paper);
  });
});
