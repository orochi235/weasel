import { useState } from 'react';
import { SceneCanvas } from '@weasel-js/core';
import { DevtoolsPanel, createInPagePanelTransport } from '@weasel-js/devtools';
import { devtools } from '@weasel-js/devtools/hook';
import { move, pick } from '@weasel-js/editing/presets';
import { DemoStage } from './DemoStage';
import s from './DevtoolsDemo.module.css';

const shape = (id: string, color: string, x: number, y: number, width: number, height: number) =>
  ({ id, kind: 'mark', layer: 'shapes', pose: { x, y, width, height }, data: { fill: { paint: { color } } } });

const SCENE = {
  version: 3,
  systemLayers: [{ id: 'shapes' }],
  nodes: [
    shape('sun', '#e8b04a', 40, 40, 80, 80),
    shape('sea', '#4a90d9', 30, 200, 260, 60),
    shape('boat', '#c0504d', 150, 160, 70, 40),
  ],
};

const AMBIENT = [devtools];

export function DevtoolsDemo() {
  const [transport] = useState(() => createInPagePanelTransport());
  return (
    <div className={s.demo}>
      <DemoStage width={320} height={300}>
        <SceneCanvas
          className="ckd-canvas"
          aria-label="Devtools demo canvas"
          scene={SCENE}
          features={[pick, move]}
          ambient={AMBIENT}
        />
      </DemoStage>
      <div className={s.panel}>
        <DevtoolsPanel transport={transport} tabs={['scene', 'state', 'dispatch']} />
      </div>
    </div>
  );
}
