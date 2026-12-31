import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  asNodeId, effectivePose, IDENTITY_POSE_COMPOSITION, pathPoseDescriptor, SceneCanvas, useScene, type RenderLayer,
  type SceneCanvasApi,
} from '@weasel-js/core';
import { textCommandFromRuns } from '@weasel-js/renderer';
import { move, pick, transform } from '@weasel-js/editing/presets';
import type { Path, Rect } from '@weasel-js/geom';
import { solid, type Fill, type Stroke } from '@weasel-js/paint';
import styles from './CompoundPathsDemo.module.css';
import { CAST } from './CompoundPathsDemo.shapes';
import { Tale } from './CompoundPathsDemo.tale';
import { DemoStage } from './DemoStage';

const SIGNATURE: RenderLayer<unknown> = {
  id: 'signature',
  label: 'Signature',
  draw: (_data, _view, dims) => [textCommandFromRuns(
    dims.width - 192, dims.height - 22,
    [{ text: 'original artwork by claude', fill: { paint: solid('#ff3344') } }],
    { fontFamily: 'sans-serif', fontSize: 14 },
  )],
};

export function CompoundPathsDemo() {
  const scene = useScene<{ fill: Fill; stroke: Stroke }, 'default', Path>({
    composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'default' }],
    initial: CAST.map(({ id, pose, fill, stroke }) => ({
      id: asNodeId(id),
      kind: 'mark',
      layer: 'default',
      pose,
      data: { fill: { paint: solid(fill) }, stroke: { paint: solid(stroke), width: 1.5 } },
    })),
  });
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  // A drag shows through pose overrides, which bump no scene version: follow them too.
  useSyncExternalStore(scene.overrides.subscribe, scene.overrides.getGeneration);
  // World (0, 0) is the canvas's content corner, inside its border, not the stage's corner.
  const canvasRef = useRef<SceneCanvasApi | null>(null);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  useLayoutEffect(() => {
    const el = canvasRef.current?.element;
    if (el) setOrigin({ x: el.offsetLeft + el.clientLeft, y: el.offsetTop + el.clientTop });
  }, []);
  const honkBounds = () => {
    const g = scene.get(asNodeId('goose'));
    if (!g) return null;
    const b = pathPoseDescriptor.getBounds(effectivePose(scene, g));
    return { x: origin.x + b.x + b.width / 2 - 18, y: origin.y + b.y - 22, width: 36, height: 16 };
  };

  return (
    <div className={styles.demo}>
      <div className={styles.stage}>
        <DemoStage width={720} height={480}>
          <SceneCanvas
            ref={canvasRef}
            className="ckd-canvas"
            features={[pick, move, transform]}
            scene={scene}
            backgroundFill={{ color: '#87ceeb' }}
            selection={{ mode: 'multiple' }}
            layers={{
              selectionOverlay: { outline: { follow: 'shape' } },
              signature: { layer: SIGNATURE, after: 'selectionOverlay' },
            }}
          />
          <HonkButton
            bounds={honkBounds()}
            onHonk={() => {
              setToast('HONK');
              window.clearTimeout(toastTimer.current);
              toastTimer.current = window.setTimeout(() => setToast(null), 900);
            }}
          />
        </DemoStage>
        {toast && <div className={styles.toast}>{toast}</div>}
      </div>
      <Tale />
    </div>
  );
}

function HonkButton({ bounds, onHonk }: { bounds: Rect | null; onHonk: () => void }) {
  if (!bounds) return null;
  return (
    <button
      type="button"
      onClick={onHonk}
      className={styles.honk}
      style={{ left: bounds.x, top: bounds.y, width: bounds.width, height: bounds.height }}
    >
      honk
    </button>
  );
}
