import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { asNodeId, createScene, SceneCanvas } from '@weasel-js/core';
import { observeSurfaceText, surfaceTextEditor, type SurfaceTextContent, type SurfaceTextEntry } from '@weasel-js/routing';
import { textPreset } from '../featurePresets';
import { useSceneTextEdit } from './useSceneTextEdit';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
});
afterEach(() => cleanup());

type D = { text: string; runs?: readonly unknown[] };
type P = { x: number; y: number; width: number; height: number };

function mount({ host = false } = {}) {
  const scene = createScene<D, 'main', P>({ systemLayers: [{ id: 'main' }] });
  for (const [id, y] of [['t', 0], ['u', 100]] as const) {
    scene.add({ id: asNodeId(id), kind: 'mark', layer: 'main', pose: { x: 0, y, width: 200, height: 40 }, data: { text: id } } as never);
  }
  function App() {
    const [frame, setFrame] = useState<HTMLDivElement | null>(null);
    useSceneTextEdit(scene as never, host ? frame : null);
    return (
      <div ref={setFrame} data-testid="frame">
        <SceneCanvas scene={scene} width={300} height={200} features={[textPreset]} />
      </div>
    );
  }
  const app = render(<App />);
  const canvas = app.getByTestId('frame').querySelector('canvas')!;
  const heard: SurfaceTextEntry[] = [];
  const stop = observeSurfaceText(() => canvas, (e) => heard.push(e));
  return { app, scene, canvas, heard, stop, textOf: (id: string) => scene.get(asNodeId(id))!.data, overlays: () => app.container.querySelectorAll('[contenteditable="true"]') };
}

const held = (text: string, more: object = {}): SurfaceTextContent => ({
  runs: [{ text, ...more }], selection: { start: text.length, end: text.length },
});

describe.each([['the canvas\'s own editor', false], ["a host's editor", true]] as const)('%s, from its canvas', (_name, host) => {
  it('opens, holds what it is given, and commits, reporting each', () => {
    const t = mount({ host });
    const editor = () => surfaceTextEditor(t.canvas)!;
    expect(editor().open()).toBeNull();
    act(() => editor().start('t'));
    expect(t.overlays()).toHaveLength(1);
    act(() => { expect(editor().write(held('typed', { bold: true }))).toBe(true); });
    expect(t.textOf('t').text).toBe('t');
    act(() => editor().end('commit'));
    expect(t.textOf('t')).toMatchObject({ text: 'typed', runs: [{ text: 'typed', bold: true }] });
    expect(t.heard.map((e) => e.end ?? e.content!.runs.map((r) => r.text).join(''))).toEqual(['t', 'typed', 'commit']);
    expect(JSON.parse(JSON.stringify(t.heard))).toEqual(t.heard);
    t.stop();
  });

  it('opens no locked node, and drops a canceled edit', () => {
    const t = mount({ host });
    const editor = () => surfaceTextEditor(t.canvas)!;
    act(() => t.scene.setLocked(asNodeId('u'), true));
    act(() => editor().start('u'));
    expect(editor().open()).toBeNull();
    act(() => editor().start('t'));
    act(() => { editor().write(held('typed')); });
    act(() => editor().end('cancel'));
    expect(t.textOf('t').text).toBe('t');
    expect(t.heard.at(-1)).toEqual({ node: 't', end: 'cancel' });
    t.stop();
  });

  it('reports an edit dropped as its editor unmounts, and serves the canvas no more', () => {
    const t = mount({ host });
    act(() => surfaceTextEditor(t.canvas)!.start('t'));
    t.app.unmount();
    expect(t.heard.at(-1)).toEqual({ node: 't', end: 'cancel' });
    expect(surfaceTextEditor(t.canvas)).toBeNull();
    t.stop();
  });
});
