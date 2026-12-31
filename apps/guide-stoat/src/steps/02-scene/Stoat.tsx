import { SceneCanvas, useScene } from '@weasel-js/core';
import type { Fill } from '@weasel-js/paint';

/** What a box holds. The default painter reads `fill` and draws `label` over it. */
interface BoxData {
  label: string;
  fill: Fill;
}

export function Stoat() {
  const scene = useScene<BoxData, 'boxes'>({
    systemLayers: [{ id: 'boxes' }],
    initial: [
      { kind: 'mark', layer: 'boxes', pose: { x: 40, y: 40, width: 120, height: 80 }, data: { label: 'Start', fill: { paint: { color: '#9ecae1' } } } },
      { kind: 'mark', layer: 'boxes', pose: { x: 220, y: 40, width: 120, height: 80 }, data: { label: 'Work', fill: { paint: { color: '#a1d99b' } } } },
      { kind: 'mark', layer: 'boxes', pose: { x: 400, y: 40, width: 120, height: 80 }, data: { label: 'Done', fill: { paint: { color: '#fdae6b' } } } },
    ],
  });
  return <SceneCanvas width={560} height={160} scene={scene} />;
}
