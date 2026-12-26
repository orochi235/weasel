import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { WeaselProvider, asNodeId, createScene, useDepRegistry, type RectPose } from '@weasel-js/core';
import { PointerContextProvider, usePointerContext } from '@weasel-js/routing/react';
import { STOAT_SCENE } from '../27-clipboard/document';
import type { StoatData, StoatLayer } from '../27-clipboard/model';
import { useStoatClipboard } from './clipboard';

const START = asNodeId('start');

/** Stoat's clipboard over a fresh scene, with the pointer context a canvas would publish its pointer to. */
function clipboardOver() {
  const scene = createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
  let pointer: ReturnType<typeof usePointerContext> = null;
  function Probe() { pointer = usePointerContext(); return null; }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <WeaselProvider><PointerContextProvider><Probe />{children}</PointerContextProvider></WeaselProvider>
  );
  const { result } = renderHook(() => {
    useStoatClipboard(scene, () => {});
    return useDepRegistry();
  }, { wrapper });
  const clipboard = () => result.current.get('clipboard')!;
  return { scene, clipboard, pointer: () => pointer! };
}

/** The ids a callback added to the scene. */
function added(scene: ReturnType<typeof clipboardOver>['scene'], run: () => void) {
  const before = new Set(scene.nodes.keys());
  act(run);
  return [...scene.nodes.keys()].filter((id) => !before.has(id));
}

it('pastes with no point by the offset, never at a pointer left over a canvas', () => {
  const { scene, clipboard, pointer } = clipboardOver();
  const start = scene.get(START)!.pose;
  act(() => { clipboard().copy([START]); });
  pointer().set({ world: { x: 900, y: 700 }, viewId: null });
  const copy = added(scene, () => { clipboard().paste(); }).map((id) => scene.get(id)!).find((node) => node.data?.role === 'box')!;
  expect(copy.pose.x).toBeLessThan(start.x + 100);
  expect(copy.pose.y).toBeLessThan(start.y + 100);
});

it('pastes at the point a context menu passes', () => {
  const { scene, clipboard } = clipboardOver();
  act(() => { clipboard().copy([START]); });
  const copy = added(scene, () => { clipboard().paste({ x: 300, y: 200 }); }).map((id) => scene.get(id)!).find((node) => node.data?.role === 'box')!;
  expect(copy.pose).toMatchObject({ x: 300, y: 200 });
});
