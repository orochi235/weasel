import { useMemo, useState } from 'react';
import {
  asNodeId, createDragPanContribution, HOME_VIEW, SceneCanvas, useScene, type CanvasSize,
} from '@weasel-js/core';
import { PointerContextProvider } from '@weasel-js/routing/react';
import type { View } from '@weasel-js/geom';
import * as corePresets from '@weasel-js/core/presets';
import { createMinimapContribution, MinimapCanvas } from '@weasel-js/minimap';
import { solid, type Fill } from '@weasel-js/paint';
import { DemoStage } from './DemoStage';
import styles from './MinimapDemo.module.css';

const COLORS = ['#7fb069', '#a48bd4', '#f0e0a8', '#e07a7a', '#5fb0c2'];

const makeRandomScene = () =>
  Array.from({ length: 12 }, (_, i) => ({
    id: asNodeId(`n${i}`),
    kind: 'mark' as const,
    layer: 'default' as const,
    pose: {
      x: Math.random() * 1000 - 200,
      y: Math.random() * 800 - 100,
      width: 60 + Math.random() * 60,
      height: 60 + Math.random() * 60,
    },
    data: { fill: { paint: solid(COLORS[i % COLORS.length]) } },
  }));

/** The inset sits in the main canvas's top-right corner. */
const cornerOf = (_outer: View, dims: CanvasSize) => ({ x: dims.width - 168, y: 8, width: 160, height: 112 });

export function MinimapDemo() {
  const [initial] = useState(makeRandomScene);
  const scene = useScene<{ fill: Fill }, 'default'>({ systemLayers: [{ id: 'default' }], initial });
  const [view, setView] = useState<View>(HOME_VIEW);
  const [mainSize, setMainSize] = useState<CanvasSize>({ width: 600, height: 400 });
  // Built once: the minimap's entry holds the state its layers read.
  const ambient = useMemo(() => [createMinimapContribution({ rect: cornerOf }), createDragPanContribution()], []);

  return (
    <PointerContextProvider>
      <div className={styles.demo}>
        <DemoStage width={600} height={400}>
          <SceneCanvas
            features={[corePresets.view]}
            className="ckd-canvas"
            scene={scene}
            view={view}
            onViewChange={setView}
            ambient={ambient}
            onResize={setMainSize}
          />
        </DemoStage>
        <aside className={styles.minimapPanel}>
          <div className={styles.minimapTitle}>Detached minimap</div>
          <DemoStage width={200} height={140}>
            <MinimapCanvas
              // Not the default, which the inset has: the crosshair skips the view the pointer is in, by id.
              id="minimap-detached"
              scene={scene}
              mainView={view}
              mainViewDims={mainSize}
              onMainViewChange={setView}
            />
          </DemoStage>
        </aside>
      </div>
    </PointerContextProvider>
  );
}
