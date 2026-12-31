import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { solid, type Fill, type Stroke } from '@weasel-js/paint';
import {
  IDENTITY_POSE_COMPOSITION, SceneCanvas, effectivePose, pathPoseDescriptor, useScene, asNodeId,
} from '@weasel-js/core';
import { textCommandFromRuns } from '@weasel-js/renderer';
import {
  joinPaths, asPolygonPath, composePath, PathBuilder, polygonFromPoints, translatePath, type Path,
} from '@weasel-js/geom';
import styles from './CompoundPathsDemo.module.css';
import type { SceneCanvasApi } from '@weasel-js/core';
import { DemoStage } from './DemoStage';
import { move, pick, transform } from '@weasel-js/editing/presets';

interface Shape { id: string; pose: Path; fill: string; stroke: string }
interface ShapeData { fill: Fill; stroke: Stroke }

const W = 720, H = 480;

function ghost(): Path {
  const b = new PathBuilder().setFillRule('evenodd');
  // Body outline: rounded dome with wavy bottom (Q segments for curls).
  b.moveTo(60, 110);
  b.quadTo(60, 40, 140, 40);
  b.quadTo(220, 40, 220, 110);
  b.lineTo(220, 200);
  b.quadTo(205, 230, 190, 200);
  b.quadTo(175, 170, 160, 200);
  b.quadTo(145, 230, 130, 200);
  b.quadTo(115, 170, 100, 200);
  b.quadTo(85, 230, 70, 200);
  b.quadTo(60, 180, 60, 160);
  b.close();
  // Eye holes — inner subpaths, evenodd punches them out.
  b.moveTo(105, 110); b.lineTo(120, 110); b.lineTo(120, 135); b.lineTo(105, 135); b.close();
  b.moveTo(160, 110); b.lineTo(175, 110); b.lineTo(175, 135); b.lineTo(160, 135); b.close();
  return b.build();
}

function duck(): Path {
  // Body is the "parent" frame; head/beak/eye are authored in the body's
  // local space (origin at body's top-left) and lifted via composePath. Eye
  // is a small inner subpath rather than a separate shape so the duck stays
  // one selectable/draggable unit. Body, head and beak wind one way and the
  // eye the other, so the joined path's nonzero fill punches out only the eye.
  const body = polygonFromPoints([
    { x: 90, y: 60 }, { x: 150, y: 70 }, { x: 160, y: 100 },
    { x: 130, y: 130 }, { x: 30, y: 130 }, { x: 0, y: 95 },
    { x: 20, y: 60 },
  ]);
  // Head/beak/eye in body's local frame (origin at body AABB top-left = (0, 60)).
  const headLocal = polygonFromPoints([
    { x: 70, y: -50 }, { x: 110, y: -55 }, { x: 130, y: -30 },
    { x: 125, y: 0 }, { x: 90, y: 5 }, { x: 70, y: -20 },
  ]);
  const beakLocal = polygonFromPoints([
    { x: 130, y: -35 }, { x: 165, y: -30 }, { x: 165, y: -18 }, { x: 130, y: -22 },
  ]);
  const eyeLocal = polygonFromPoints([
    { x: 95, y: -35 }, { x: 95, y: -28 }, { x: 102, y: -28 }, { x: 102, y: -35 },
  ]);
  return joinPaths([body, ...[headLocal, beakLocal, eyeLocal].map((p) => asPolygonPath(composePath(body, p)))]);
}

function pilferer(): Path {
  // Disjoint subpaths under one pose: hat + cape, no touching.
  const b = new PathBuilder();
  // Hat brim + crown.
  b.moveTo(0, 30); b.lineTo(90, 30); b.lineTo(90, 40); b.lineTo(0, 40); b.close();
  b.moveTo(20, 0); b.lineTo(70, 0); b.lineTo(70, 30); b.lineTo(20, 30); b.close();
  // Cape (separate subpath, gap above).
  b.moveTo(0, 70); b.lineTo(90, 70); b.lineTo(110, 130); b.lineTo(-20, 130); b.close();
  return b.build();
}

function goose(): Path {
  // Tall, narrow — long neck up, plump body at bottom. Single non-self-
  // intersecting outline so winding-fill matches the visual silhouette.
  return polygonFromPoints([
    { x: 35, y: 0 },   // beak top
    { x: 55, y: 5 },
    { x: 50, y: 18 },
    { x: 45, y: 30 },  // neck top right
    { x: 45, y: 180 },
    { x: 75, y: 195 },
    { x: 80, y: 230 },
    { x: 60, y: 250 },
    { x: 20, y: 250 },
    { x: 0, y: 230 },
    { x: 5, y: 195 },
    { x: 35, y: 180 }, // neck bottom left
    { x: 35, y: 30 },  // neck top left
    { x: 30, y: 18 },
    { x: 25, y: 5 },
  ]);
}

function octopus(): Path {
  const b = new PathBuilder();
  // Central body: closed blob.
  const cx = 100, cy = 100, r = 35;
  b.moveTo(cx + r, cy);
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  b.close();
  // Eight tentacles as open polylines (no close).
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sx = cx + Math.cos(a) * r;
    const sy = cy + Math.sin(a) * r;
    b.moveTo(sx, sy);
    for (let k = 1; k <= 6; k++) {
      const t = k / 6;
      const wob = Math.sin(t * Math.PI * 2 + i) * 12;
      const ex = sx + Math.cos(a) * 70 * t + Math.cos(a + Math.PI / 2) * wob;
      const ey = sy + Math.sin(a) * 70 * t + Math.sin(a + Math.PI / 2) * wob;
      b.lineTo(ex, ey);
    }
  }
  return b.build();
}

const INITIAL: Shape[] = [
  { id: 'ghost',      pose: translatePath(ghost(),      40,  40), fill: '#e8e8f0', stroke: '#1a130d' },
  { id: 'duck',       pose: translatePath(duck(),      330,  60), fill: '#f5c542', stroke: '#7a5b10' },
  { id: 'pilferer',   pose: translatePath(pilferer(),  540,  60), fill: '#2a2a32', stroke: '#000' },
  { id: 'goose',      pose: translatePath(goose(),     620, 200), fill: '#fafafa', stroke: '#1a130d' },
  { id: 'octopus',    pose: translatePath(octopus(),    50, 240), fill: '#c47ad4', stroke: '#5a2e6a' },
];

export function CompoundPathsDemo() {
  const scene = useScene<ShapeData, 'default', Path>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'default' }],
    initial: INITIAL.map((s) => ({
      kind: 'mark',
      layer: 'default',
      pose: s.pose,
      data: { fill: { paint: solid(s.fill) }, stroke: { paint: solid(s.stroke), width: 1.5 } },
      id: asNodeId(s.id),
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
        <DemoStage width={W} height={H}>
          <SceneCanvas features={[pick, move, transform]}
            ref={canvasRef}
            className="ckd-canvas"
            scene={scene}
            backgroundFill={{ color: '#87ceeb' }}
            selection={{ mode: 'multiple' }}
            layers={{
              selectionOverlay: { outline: { follow: 'shape' } },
              signature: {
                layer: {
                  id: 'signature',
                  label: 'Signature',
                  draw: (_data, _view, dims) => {
                    // GL renders MSDF text from registered fonts only.
                    const text = 'original artwork by claude';
                    const charW = 7;
                    return [textCommandFromRuns(
                      dims.width - 10 - text.length * charW,
                      dims.height - 8 - 14,
                      [{ text, fill: { paint: { kind: 'solid', color: '#ff3344' } } }],
                      { fontFamily: 'sans-serif', fontSize: 14 },
                    )];
                  },
                },
                after: 'selectionOverlay',
              },
            }}
          />
          <HonkButton
            getBounds={honkBounds}
            onHonk={() => {
              setToast('HONK');
              window.clearTimeout(toastTimer.current);
              toastTimer.current = window.setTimeout(() => setToast(null), 900);
            }}
          />
        </DemoStage>
        {toast && (
          <div className={styles.toast}>
            {toast}
          </div>
        )}
      </div>
      <aside className={styles.story}>
        <h3 className={styles.title}>
          The Tale of the Ghost, the Duck, the Pilferer, the Goose, and the Octopus
        </h3>
        <p className={styles.lead}>
          The afternoon hung over the canvas like a damp beach towel —
          cyan, patient, vaguely chlorinated. The Ghost drifted in expecting
          a quiet haunt and found instead a crime in progress, which is the
          ghost equivalent of going out for milk and walking into a heist.
          The Pilferer (a hat and a cape with no discernible body, like
          a noun without a verb) was attempting to abscond with the Duck's
          lunch: a tidy stack of compound polygons, evenodd-filled, lightly
          seasoned.
        </p>
        <p>
          "Excuse me," said the Duck, with the polite menace of a small
          creature who has lawyers.
        </p>
        <p>
          "<strong>HONK</strong>," said the Goose, who had been waiting all
          morning for an excuse and roughly a decade for an audience. The
          honk landed like a dropped piano in a library. The button above
          her head depressed itself out of sheer peer pressure. The
          Pilferer froze the way only a hat can freeze — which is to say,
          theatrically, and slightly to the left. The cape rippled. The hat
          trembled. Somewhere, a metaphor wept.
        </p>
        <p>
          From beneath the dock — because of course there was a dock; there
          is <em>always</em> a dock — the Octopus unspooled six tentacles,
          then seven, then eight, like a magician pulling regret out of a
          sleeve. With the gentleness of a sommelier and the precision of a
          tax audit, she relieved the Pilferer of the stolen polygons.
          The cape collapsed in defeat. The hat sighed. (Hats can sigh.
          You've just never listened.)
        </p>
        <p>
          The Duck quacked her thanks in three-part harmony with herself
          and offered everyone a share. The Ghost, who could not eat,
          settled instead for haunting the leftovers, which is haunting on
          easy mode. The Goose honked once more, for closure. The Octopus
          took a bow in eight directions simultaneously, which is showing
          off, frankly.
        </p>
        <p>
          And so peace returned to the canvas — fragile, pixel-perfect,
          and absolutely doomed to last only until the next resize.
        </p>
        <p className={styles.byline}>
          — a story by Claude (Opus 4.7)
        </p>
      </aside>
    </div>
  );
}

function HonkButton({ getBounds, onHonk }: { getBounds: () => { x: number; y: number; width: number; height: number } | null; onHonk: () => void }) {
  const b = getBounds();
  if (!b) return null;
  return (
    <button
      type="button"
      onClick={onHonk}
      className={styles.honk}
      style={{ left: b.x, top: b.y, width: b.width, height: b.height }}
    >
      honk
    </button>
  );
}
