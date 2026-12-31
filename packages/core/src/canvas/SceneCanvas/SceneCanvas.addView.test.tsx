import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, act } from '@testing-library/react';
import { createRef } from 'react';
import type { DrawCommand } from '@weasel-js/renderer';
import type { RenderLayer } from 'core/layers/render';
import { createScene } from 'core/scene/scene';
import type { View } from 'core/viewport/view';
import { SceneCanvas } from './SceneCanvas';
import type { CanvasViewHandle, SceneCanvasApi } from '../extension/canvasExtension';
import type { CanvasViewProps } from '../subviews/canvasViewProps';

const ROOT: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 400, height: 300, dpr: 1 };
const probe = (color: string): RenderLayer<unknown> => ({
  id: 'probe', label: 'Probe', space: 'screen',
  draw: () => [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 4, height: 4 }, fill: { paint: { kind: 'solid', color } } }],
});
const pip = (color: string, defaultView: View = ROOT): CanvasViewProps => ({
  id: 'pip', bounds: { x: 0, y: 0, width: 100, height: 100 }, defaultView, paint: false, layers: () => [probe(color)],
});

beforeAll(() => {
  (HTMLCanvasElement.prototype as unknown as Record<string, unknown>).getContext = vi.fn(() => null);
});

const flat = (cmds: readonly DrawCommand[]): DrawCommand[] =>
  cmds.flatMap((c) => (c.kind === 'group' ? [c, ...flat(c.children)] : [c]));

describe('SceneCanvasApi.addView', () => {
  it('stops a handle drawing once a re-add with its id has replaced it', () => {
    const api = createRef<SceneCanvasApi>();
    const scene = createScene<{ kind: 'rect' }, 'main', { x: number; y: number; width: number; height: number }>({ systemLayers: [{ id: 'main' }] });
    render(<SceneCanvas scene={scene} layers={{}} width={400} height={300} view={ROOT} ref={api} />);
    let first: CanvasViewHandle | undefined;
    let second: CanvasViewHandle | undefined;
    act(() => { first = api.current!.addView(pip('#111111')); });
    expect(flat(first!.draw({}, ROOT, DIMS)).length).toBeGreaterThan(0);
    act(() => {
      second = api.current!.addView(pip('#222222', { ...ROOT, x: 80 }));
      expect(second.draw({}, ROOT, DIMS)).toEqual([]);
      expect(second.content({}, ROOT, DIMS)).toBeNull();
    });
    expect(JSON.stringify(second!.draw({}, ROOT, DIMS))).toContain('#222222');
    expect(first!.draw({}, ROOT, DIMS)).toEqual([]);
  });

  it('hands over what the view draws, sized to its bounds, for an export at another density', () => {
    const api = createRef<SceneCanvasApi>();
    const scene = createScene<{ kind: 'rect' }, 'main', { x: number; y: number; width: number; height: number }>({ systemLayers: [{ id: 'main' }] });
    render(<SceneCanvas scene={scene} layers={{}} width={400} height={300} view={ROOT} ref={api} />);
    let first: CanvasViewHandle | undefined;
    act(() => { first = api.current!.addView(pip('#444444')); });
    const stack = first!.content({}, ROOT, DIMS)!;
    expect(stack.size).toEqual({ width: 100, height: 100 });
    expect(stack.layers.map((l) => l.id)).toContain('probe');
    act(() => { api.current!.addView(pip('#555555')); });
    expect(first!.content({}, ROOT, DIMS)).toBeNull();
  });

  it('keeps a re-add of the same props when the handle it replaced removes', () => {
    const api = createRef<SceneCanvasApi>();
    const scene = createScene<{ kind: 'rect' }, 'main', { x: number; y: number; width: number; height: number }>({ systemLayers: [{ id: 'main' }] });
    render(<SceneCanvas scene={scene} layers={{}} width={400} height={300} view={ROOT} ref={api} />);
    const shared = pip('#333333');
    let first: CanvasViewHandle | undefined;
    let second: CanvasViewHandle | undefined;
    act(() => { first = api.current!.addView(shared); });
    act(() => {
      const removed = api.current!.addView(shared);
      expect(removed.content({}, ROOT, DIMS)).toBeNull();
      removed.remove();
      second = api.current!.addView(shared);
      expect(second.draw({}, ROOT, DIMS)).toEqual([]);
    });
    act(() => { first!.remove(); });
    expect(JSON.stringify(second!.draw({}, ROOT, DIMS))).toContain('#333333');
  });
});
