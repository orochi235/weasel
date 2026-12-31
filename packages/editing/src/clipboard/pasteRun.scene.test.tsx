/** One run of pastes per scene and copy: the Paste command (`useClipboardOps`) and Cmd+V (the weasel-JSON handler)
 *  step on from each other, through any adapter over the scene. */
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createEditingSession, createScene } from '@weasel-js/core/engine';
import { sceneToAdapter, type IngestCtx } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { useClipboardOps } from './clipboardOps';
import { buildWeaselClipboardText, embedWeaselMetadataInSvg } from './wireFormat';
import { kitWeaselJsonHandler } from '../ingest/weaselJsonHandler';

interface Pose { x: number; y: number; width: number; height: number }

/** A scene holding one box at x 10, three adapters over it (an app's and two canvases'), and the Paste command. */
function setup() {
  const scene = createScene<{ label: string }, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
  const box = scene.add({ kind: 'mark', layer: 'main', pose: { x: 10, y: 10, width: 20, height: 20 }, data: { label: 'box' } });
  let selection: string[] = [box];
  const selected = { get: () => selection, set: (ids: readonly string[]) => { selection = [...ids]; } };
  const session = createEditingSession(scene);
  const [app, left, right] = [0, 1, 2].map(() => sceneToAdapter(session, { selection: selected }));
  const onPaste = vi.fn();
  const onPasteOmitted = vi.fn();
  type Replacer = (key: string, value: unknown) => unknown;
  const { result, rerender } = renderHook(({ jsonReplacer }: { jsonReplacer?: Replacer }) =>
    useClipboardOps(app!, { getSelection: () => selection as NodeId[], jsonReplacer, onPaste, onPasteOmitted }),
  { initialProps: {} });
  const replace = (jsonReplacer: Replacer) => rerender({ jsonReplacer });
  /** Cmd+V on a canvas whose adapter is `adapter`, of `text` as the system clipboard holds it. */
  const cmdV = (adapter: typeof app, text: string, point: { x: number; y: number } | null = null) => {
    const ctx = {
      point,
      clipboard: { adapter },
      applyOps: (ops: never[], label: string) => adapter!.applyOps(ops, label),
      operands: { get: () => selection, set: selected.set },
    } as unknown as IngestCtx;
    void kitWeaselJsonHandler.handle([{ kind: 'string', mime: 'text/plain', text }], ctx);
  };
  /** The copy as `useClipboardOps` writes it to the system clipboard. */
  const copied = () => buildWeaselClipboardText(app!.snapshotSelection([box]).items);
  /** The x of each box pasted so far by the run, in the order made: a drop lands far below the rest. */
  const pastedXs = () => [...scene.nodes.values()].filter((n) => n.id !== box && n.pose.y < 200).map((n) => n.pose.x);
  return { scene, session, box, app, left, right, clipboard: () => result.current, cmdV, copied, pastedXs, replace, onPaste, onPasteOmitted, select: selected.set };
}

describe('a run of pastes is the scene\'s', () => {
  it('steps Cmd+V on from the Paste command, and the Paste command on from Cmd+V', () => {
    const t = setup();
    act(() => { t.clipboard().copy(); });
    const text = t.copied();
    act(() => { t.clipboard().paste(); });
    t.cmdV(t.left, text);
    act(() => { t.clipboard().paste(); });
    expect(t.pastedXs()).toEqual([22, 34, 46]);
  });

  it('names the in-memory copy with the JSON options from copy time', () => {
    const t = setup();
    act(() => { t.clipboard().copy(); });
    const text = t.copied();
    t.replace((key, value) => key === 'label' ? 'changed' : value);
    act(() => { t.clipboard().paste(); });
    t.cmdV(t.left, text);
    expect(t.pastedXs()).toEqual([22, 34]);
  });

  it('steps on across two canvases over one scene, and from a copy carried in an SVG', () => {
    const t = setup();
    act(() => { t.clipboard().copy(); });
    const text = t.copied();
    t.cmdV(t.left, text);
    t.cmdV(t.right, embedWeaselMetadataInSvg('<svg xmlns="http://www.w3.org/2000/svg"></svg>', text));
    t.cmdV(t.left, text);
    expect(t.pastedXs()).toEqual([22, 34, 46]);
  });

  it('keeps the next cascade step available when either paste route is refused', () => {
    const t = setup();
    act(() => { t.clipboard().copy(); });
    t.session.setReadOnly(true);
    act(() => { t.clipboard().paste(); });
    t.cmdV(t.left, t.copied());
    expect(t.pastedXs()).toEqual([]);
    expect(t.app?.getSelection()).toEqual([t.box]);
    expect(t.onPaste).not.toHaveBeenCalled();
    expect(t.onPasteOmitted).toHaveBeenCalledWith([]);
    t.session.setReadOnly(false);
    act(() => { t.clipboard().paste(); });
    expect(t.pastedXs()).toEqual([22]);
  });

  it('starts over on a new copy, and a drop neither reads nor moves the run', () => {
    const t = setup();
    act(() => { t.clipboard().copy(); });
    const text = t.copied();
    t.cmdV(t.left, text);
    t.cmdV(t.right, text, { x: 300, y: 300 });
    act(() => { t.clipboard().paste(); });
    t.select([t.box]);
    act(() => { t.clipboard().copy(); });
    t.cmdV(t.left, text);
    expect(t.scene.nodes.size).toBe(5);
    expect(t.pastedXs()).toEqual([22, 34, 22]);
  });
});
