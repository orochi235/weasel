import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createScene } from '../scene/scene';
import { useScene } from '../scene/useScene';
import { asNodeId } from '../scene/types';
import { pageIdOf, pageNodeOf, pageRunOf } from './pageNodes';
import { resizePage } from './pageEdits';
import { usePlacedPages } from './usePlacedPages';

const PAGE = asNodeId('p1');

function useDoc() {
  return useScene<{ n: string } | undefined, 'back' | 'ink'>({
    systemLayers: [{ id: 'back', locked: true }, { id: 'ink' }],
    pages: { pages: [{ id: 'p1', width: 100, height: 50 }, { id: 'p2', width: 100, height: 50 }], layout: { gap: 10 }, pasteboard: true },
    initial: [{ id: asNodeId('box'), parent: PAGE, kind: 'mark', layer: 'ink', pose: { x: 5, y: 5, width: 10, height: 10 }, data: { n: 'box' } }],
  });
}

describe('a scene made with its pages', () => {
  it('has its page run before `initial`, so a node there sits on a page, with nothing to undo', () => {
    const { result } = renderHook(useDoc);
    const scene = result.current;
    expect(scene.get(pageRunOf(scene)!)!.layer).toBe('ink');
    expect(pageIdOf(scene, asNodeId('box'))).toBe('p1');
    expect(scene.get(pageRunOf(scene)!)!.pageRun).toEqual({ gap: 10, pasteboard: true });
    expect(scene.canUndo()).toBe(false);
  });

  it('puts the page run on a locked layer that holds initial page content', () => {
    const scene = createScene<null, 'paper' | 'ink'>({
      systemLayers: [{ id: 'paper', locked: true }, { id: 'ink' }],
      pages: { pages: [{ id: 'p1', width: 100, height: 50 }] },
      initial: [
        { id: asNodeId('box'), parent: PAGE, kind: 'mark', layer: 'paper', pose: { x: 5, y: 5, width: 10, height: 10 }, data: null },
      ],
    });
    expect(scene.get(pageRunOf(scene)!)?.layer).toBe('paper');
    expect(scene.get(PAGE)?.layer).toBe('paper');
    expect(scene.get(asNodeId('box'))).toMatchObject({ parent: PAGE, layer: 'paper' });
  });

  it('answers the same placed pages until a page changes', () => {
    const { result } = renderHook(() => {
      const scene = useDoc();
      return { scene, placed: usePlacedPages(scene) };
    });
    const first = result.current.placed;
    expect(first.map((p) => [p.id, p.x])).toEqual([['p1', 0], ['p2', 110]]);
    act(() => result.current.scene.setPose(asNodeId('box'), { x: 6, y: 5, width: 10, height: 10 }));
    expect(result.current.placed).toBe(first);
    act(() => resizePage(result.current.scene, 'p1', { width: 120, height: 50 }));
    expect(result.current.placed).not.toBe(first);
    expect(result.current.placed[0]!.width).toBe(120);
  });

  it('gives the page run an id none of the initial nodes states, under a sequential generateId', () => {
    let n = 0;
    const scene = createScene<null, 'ink', { x: number; y: number; width: number; height: number }>({
      systemLayers: [{ id: 'ink' }],
      generateId: () => asNodeId(`g${n++}`),
      pages: { pages: [{ id: 'p1', width: 100, height: 50 }] },
      initial: [
        { id: asNodeId('g0'), kind: 'mark', layer: 'ink', pose: { x: 5, y: 5, width: 10, height: 10 }, data: null },
        { id: asNodeId('g1'), kind: 'mark', layer: 'ink', pose: { x: 5, y: 5, width: 10, height: 10 }, data: null },
      ],
    });
    expect(pageRunOf(scene)).not.toBeNull();
    expect(['g0', 'g1', 'p1']).not.toContain(pageRunOf(scene));
    expect(scene.get(asNodeId('g0'))).toBeDefined();
  });

  it('preserves an initial content ID shared with a logical page ID', () => {
    let next = 0;
    const scene = createScene<null, 'ink', { x: number; y: number; width: number; height: number }>({
      systemLayers: [{ id: 'ink' }],
      pages: { pages: [{ id: 'p1', width: 100, height: 50 }, { id: 'g2', width: 100, height: 50 }] },
      generateId: () => asNodeId(`g${next++}`),
      initial: [
        { id: asNodeId('p1'), kind: 'mark', layer: 'ink', pose: { x: 5, y: 5, width: 10, height: 10 }, data: null },
        { id: asNodeId('g0'), kind: 'mark', layer: 'ink', pose: { x: 5, y: 5, width: 10, height: 10 }, data: null },
      ],
    });
    expect(scene.get(asNodeId('p1'))?.kind).toBe('mark');
    expect(scene.get(asNodeId('g0'))?.kind).toBe('mark');
    expect(pageNodeOf(scene, 'p1')).toBe('g3');
    expect(pageNodeOf(scene, 'g2')).toBe('g2');
  });
});
