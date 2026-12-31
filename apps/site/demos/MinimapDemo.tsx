import { useMemo, useState } from 'react';
import { solid, type Fill } from '@weasel-js/paint';
import { asNodeId, SceneCanvas, createDragPanContribution, useScene } from '@weasel-js/core';
import { PointerContextProvider } from '@weasel-js/routing/react';
import * as corePresets from '@weasel-js/core/presets';
import { MinimapCanvas, createMinimapContribution } from '@weasel-js/minimap';
import type { CanvasSize } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { Button } from '@weasel-js/ui/components/Button';
import styles from './MinimapDemo.module.css';
import { DemoStage } from './DemoStage';
import { useSelection } from '@weasel-js/editing';
import { fixedText } from './fixedText';

interface NodeData { fill: Fill }
type LayerId = 'default';
interface Pose { x: number; y: number; width: number; height: number }

const MAIN_W = 600, MAIN_H = 400;
const MINI_W = 200, MINI_H = 140;
/** The in-surface minimap: a view in the main canvas's top-right corner. */
const INSET = (_outer: View, dims: CanvasSize) => ({ x: dims.width - 168, y: 8, width: 160, height: 112 });

const COLORS = ['#7fb069', '#a48bd4', '#f0e0a8', '#e07a7a', '#5fb0c2'];

function makeRandomScene() {
  const items = [];
  for (let i = 0; i < 12; i++) {
    items.push({
      id: asNodeId(`n${i}`),
      kind: 'mark' as const,
      layer: 'default' as LayerId,
      pose: {
        x: Math.random() * 1000 - 200,
        y: Math.random() * 800 - 100,
        width: 60 + Math.random() * 60,
        height: 60 + Math.random() * 60,
      },
      data: { fill: { paint: solid(COLORS[i % COLORS.length]) } },
    });
  }
  return items;
}

export function MinimapDemo() {
  const [initial] = useState(makeRandomScene);
  const scene = useScene<NodeData, LayerId, Pose>({
    systemLayers: [{ id: 'default' }],
    initial,
  });
  const selection = useSelection({ scene });
  const [view, setView] = useState<View>({ x: 0, y: 0, scale: { x: 1, y: 1 } });
  const [mainSize, setMainSize] = useState<CanvasSize>({ width: MAIN_W, height: MAIN_H });
  // Built once: the entry holds the state its layers read.
  const inset = useMemo(() => createMinimapContribution({ rect: INSET }), []);
  const ambient = useMemo(() => [inset, createDragPanContribution()], [inset]);

  return (
    <PointerContextProvider>
      <div className={styles.demo}>
        <div className={styles.header}>
          <Button onClick={() => setView({ x: 0, y: 0, scale: { x: 1, y: 1 } })}>Reset</Button>
          <span className={styles.viewLabel}>
            view: ({fixedText(view.x)}, {fixedText(view.y)}) ×{view.scale.x.toFixed(2)}
          </span>
        </div>
        <div className={styles.row}>
          <DemoStage width={MAIN_W} height={MAIN_H}>
            <SceneCanvas features={[corePresets.view]}
              className="ckd-canvas"
              scene={scene}
              selection={selection}
              view={view}
              onViewChange={setView}
              ambient={ambient}
              onResize={setMainSize}
            />
          </DemoStage>
          <aside className={styles.minimapPanel}>
            <div className={styles.minimapTitle}>
              Detached minimap
            </div>
            <DemoStage width={MINI_W} height={MINI_H}>
              <MinimapCanvas
                scene={scene}
                mainView={view}
                mainViewDims={mainSize}
                onMainViewChange={setView}
                fit="scene"
                id="minimap-detached"
              />
            </DemoStage>
          </aside>
        </div>
      </div>
    </PointerContextProvider>
  );
}
