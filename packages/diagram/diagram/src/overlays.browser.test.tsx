import { createScene, type RectPose, type SceneCanvasApi } from '@weasel-js/core';
import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { DiagramSceneData } from './fromData';
import { useOverlayPlacement } from './overlays';

it('recenters an idle overlay after a padding-only resize', async () => {
  const scene = createScene<DiagramSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const target = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 40, y: 40, width: 40, height: 40 } });
  const element = document.createElement('div');
  element.style.cssText = 'position: absolute; left: 0; top: 0; width: 200px; height: 200px';
  document.body.append(element);
  const canvas = { current: {
    element,
    getView: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }),
    subscribeFrame: () => () => {},
  } as unknown as SceneCanvasApi };
  function Overlay() {
    const ref = useOverlayPlacement(canvas, scene, [{ target, content: null }]);
    return <div ref={ref(target)} data-testid="overlay" style={{ width: 20, height: 20, boxSizing: 'content-box' }} />;
  }
  const rendered = render(<Overlay />);
  try {
    const overlay = rendered.getByTestId('overlay');
    await expect.poll(() => overlay.style.transform).toBe('translate(50px, 50px)');
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    overlay.style.padding = '10px';
    await expect.poll(() => overlay.style.transform).toBe('translate(40px, 40px)');
  } finally {
    rendered.unmount();
    element.remove();
  }
});
