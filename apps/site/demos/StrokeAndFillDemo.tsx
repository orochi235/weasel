import { useMemo, useRef, useState } from 'react';
import { solid, solidStroke, hexToRgba, rgbaToHex, vertexHalfWidths } from '@weasel-js/paint';
import {
  SceneCanvas, WeaselProvider, asNodeId, pressureToWidth, useScene, type InsertNodeFactories, type Scene, pathNode,
} from '@weasel-js/core';
import { useActionsRegistry } from '@weasel-js/routing/react';
import type { InvokeParams } from '@weasel-js/routing';
import {
  asPolygonPath, boundsOfPath, pathFromD, pathToAnchors, polylineFromPoints, regularPolygonPath, type Path, type View,
} from '@weasel-js/geom';
import { usePencilTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { ColorField } from '@weasel-js/ui/components/ColorField';
import { FillStrokeSwatch } from '@weasel-js/ui/components/FillStrokeSwatch';
import type { PaintSlot, Paint, GradientPaint, Stroke, Fill } from '@weasel-js/paint';
import { SceneGradientHandles } from '@weasel-js/ui-canvas/components/SceneGradientHandles';
import { Field } from '@weasel-js/ui/components/Field';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { useActionEdit } from '@weasel-js/ui/components/ActionEdit';
import { PaintField } from '@weasel-js/ui/components/PaintField';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { DemoStage } from './DemoStage';
import { useSelection } from '@weasel-js/editing';
import { edit, pick } from '@weasel-js/editing/presets';

const W = 600, H = 420;

/** Everything the default path painter reads. `vertexColors` is one RGBA per
 *  anchor of `path`; `stroke.vertexWidths` is one width per anchor. */
interface PaintedData {
  path: Path;
  fill?: Fill | null;
  stroke?: Stroke | null;
  vertexColors?: number[];
}

type LayerId = 'default';

const SWATCH = asNodeId('swatch');
const PETAL = asNodeId('petal');
const RIBBON = asNodeId('ribbon');

/** `units: 'bounds'` stores the geometry as fractions of the node's own box,
 *  so the paint survives pan, zoom and resize — and is the frame
 *  `SceneGradientHandles` resolves against. */
const GRADIENT: GradientPaint = {
  kind: 'linear-gradient',
  from: { x: 0.1, y: 0.1 },
  to: { x: 0.9, y: 0.9 },
  stops: [
    { offset: 0, color: '#0fb5a8' },
    { offset: 0.55, color: '#c84edb' },
    { offset: 1, color: '#f4c43c' },
  ],
  units: 'bounds',
};

const RAINBOW: [number, number, number, number][] = [
  [1.0, 0.2, 0.3, 1.0],
  [1.0, 0.6, 0.1, 1.0],
  [1.0, 0.9, 0.2, 1.0],
  [0.3, 0.9, 0.4, 1.0],
  [0.2, 0.7, 0.95, 1.0],
  [0.4, 0.4, 0.95, 1.0],
  [0.7, 0.3, 0.9, 1.0],
];

const TAPER_POINTS = [
  { x: 40, y: 380 },
  { x: 170, y: 290 },
  { x: 300, y: 380 },
  { x: 430, y: 290 },
  { x: 560, y: 380 },
];

/** The ribbon's widths over `anchors` anchors: 4 at each end, `center` at every anchor between. */
const taperWidths = (anchors: number, center: number): number[] =>
  Array.from({ length: anchors }, (_, i) => (i === 0 || i === anchors - 1 ? 4 : center));

/** Whether any anchor of `stroke` takes its width, or one side of it, from the stroke's own `width`. */
const followsWidth = (stroke: Stroke, anchors: number): boolean => {
  const widths = stroke.vertexWidths;
  if (!widths || widths.length < anchors) return true;
  return widths.some((w) => {
    const own = vertexHalfWidths(w, Number.NaN);
    return Number.isNaN(own.left) || Number.isNaN(own.right);
  });
};

/** A leaf whose pose is its path's bounds — the shape the kit's own tools
 *  produce, so the default painter draws it and `editAnchors` edits it. */
function leaf(id: ReturnType<typeof asNodeId>, path: Path, data: Omit<PaintedData, 'path'>) {
  return pathNode<Omit<PaintedData, 'path'>, LayerId>(id, path, data, { layer: 'default' });
}

export function StrokeAndFillDemo() {
  return (
    <WeaselProvider>
      <StrokeAndFill />
    </WeaselProvider>
  );
}

function StrokeAndFill() {
  const pencil = usePencilTool();
  const scene = useScene<PaintedData, LayerId>({
    systemLayers: [{ id: 'default' }],
    initial: [
      leaf(SWATCH, pathFromD('M40 40 H280 V210 H40 Z'), {
        fill: { paint: GRADIENT },
        stroke: solidStroke('#1d2733ff', 6),
      }),
      leaf(PETAL, regularPolygonPath({ x: 430, y: 125 }, 85, RAINBOW.length, -Math.PI / 2), {
        // A placeholder fill: the renderer only enters the per-vertex shader
        // path for a command that has one, and the vertex colors win in it.
        fill: { paint: solid('#ffffffff') },
        vertexColors: RAINBOW.flat(),
      }),
      leaf(RIBBON, polylineFromPoints(TAPER_POINTS), {
        stroke: {
          ...solidStroke('#7fb069ff', 4),
          vertexWidths: taperWidths(TAPER_POINTS.length, 20),
          cap: 'round',
          join: 'miter',
        },
      }),
    ],
  });
  const selection = useSelection({ scene, initial: [SWATCH] });
  const [view, setView] = useState<View>({ x: 0, y: 0, scale: { x: 1, y: 1 } });
  const [slot, setSlot] = useState<PaintSlot>('fill');
  const hostRef = useRef<HTMLDivElement>(null);

  const selectedId = selection.get()[0] ?? null;

  // One anchor per captured sample (`polylineFromPoints`, not a curve fit) so
  // `vertexWidths[i]` lines up with anchor i exactly. Mapping the pointer
  // trail to geometry is the consumer's call, which is why the pressure curve
  // lives in an `insertNodeFactories` entry rather than on the pencil tool.
  const insertNodeFactories = useMemo((): InsertNodeFactories => ({
    pencil: (_bounds, { samples }) => {
      if (samples.length < 2) return null;
      const path = polylineFromPoints(samples);
      const { x, y, width, height } = boundsOfPath(path);
      return {
        data: {
          path,
          stroke: {
            ...solidStroke('#a48bd4ff', 4),
            vertexWidths: samples.map((s) => pressureToWidth(s.pressure ?? 0, {
              minWidth: 1, maxWidth: 18, gamma: 1.6,
            })),
            cap: 'round' as const,
            join: 'round' as const,
          },
        },
        pose: { x, y, width, height },
      };
    },
  }), []);

  return (
    <div className="ckd-row">
      <div className="ckd-demo">
        <ToolPalette orientation="horizontal" />
        <div className="ckd-canvas-frame" ref={hostRef}>
          <DemoStage width={W} height={H}>
            <SceneCanvas
              features={[pick, edit, pathTools.paths]}
              className="ckd-canvas"
              scene={scene}
              selection={selection}
              view={view}
              onViewChange={setView}
              tools={{ pencil }}
              insertNodeFactories={insertNodeFactories}
            />
          </DemoStage>
          <SceneGradientHandles
            scene={scene}
            containerRef={hostRef}
            nodeId={selectedId}
            slot={slot}
            view={view}
          />
        </div>
      </div>
      <PaintPanel scene={scene} nodeId={selectedId} slot={slot} onFocusSlot={setSlot} />
    </div>
  );
}

function PaintPanel({
  scene, nodeId, slot, onFocusSlot,
}: {
  scene: Scene<PaintedData, LayerId>;
  nodeId: string | null;
  slot: PaintSlot;
  onFocusSlot: (slot: PaintSlot) => void;
}) {
  const actions = useActionsRegistry();
  const node = nodeId ? scene.get(asNodeId(nodeId)) : undefined;

  // The style actions (`setFill`, `setStroke`, `setStrokeWidth`, `setVertexColor`) paint the selection, so the
  // panel commits through them rather than writing `data` itself: one undo entry each, and the same path a color
  // picker or a keybinding takes.
  const run = <Id extends string>(actionId: Id, params: InvokeParams<Id>): void => {
    actions?.begin(actionId, params)?.end('commit');
  };
  const paint = (which: PaintSlot, next: Paint | null): void => run(which === 'fill' ? 'setFill' : 'setStroke', { paint: next });
  const data = node?.data;
  const stroke = data?.stroke;
  const width = typeof stroke?.width === 'number' ? stroke.width : 1;
  const anchors = data ? pathToAnchors(asPolygonPath(data.path)).anchors.reduce((n, sub) => n + sub.length, 0) : 0;
  // Width moves only what follows the stroke's own width; the ribbon's and a pencil stroke's anchors all set theirs.
  const showWidth = stroke ? followsWidth(stroke, anchors) : false;
  // The ribbon's taper: its inner anchors' width, which anchor edits keep one entry each.
  const ribbonWidths = node?.id === RIBBON ? stroke?.vertexWidths : undefined;
  const taperSides = ribbonWidths && ribbonWidths.length > 2 ? vertexHalfWidths(ribbonWidths[1], width) : undefined;
  const taper = taperSides && taperSides.left + taperSides.right;
  // A slider drag runs its action from press to release, so it is one undo step however many moves it has.
  const widthEdit = useActionEdit('setStrokeWidth', (w: number) => ({ width: w }), width);
  const taperEdit = useActionEdit(
    'setStrokeWidth',
    (t: number) => ({ vertexWidths: taperWidths(ribbonWidths?.length ?? 0, t), ids: [RIBBON] }),
    taper ?? 0,
  );

  if (!node || !data) {
    return (
      <div className="ckd-panel">
        <div className="ckd-panel-title">Paint</div>
        <p className="ckd-panel-note"><em>Click a shape to paint it.</em></p>
      </div>
    );
  }

  return (
    <div className="ckd-panel">
      <div className="ckd-panel-title">Paint</div>
      <div className="ckd-paint-rows">
        {data.vertexColors
          ? (
            <div className="ckd-field">
              <span>Vertices</span>
              <div className="ckd-vertex-swatches">
                {chunk(data.vertexColors).map((rgba, i) => (
                  <ColorField
                    key={i}
                    value={rgbaToHex(rgba)}
                    aria-label={`Vertex ${i + 1}`}
                    onChange={(hex) => run('setVertexColor', { index: i, rgba: hexToRgba(hex) })}
                  />
                ))}
              </div>
            </div>
          )
          : (
            <div className="ckd-field">
              <span>Paint</span>
              <FillStrokeSwatch
                fill={data.fill?.paint ?? null}
                stroke={data.stroke?.paint ?? null}
                target={slot}
                onTargetChange={onFocusSlot}
                onChange={paint}
              />
            </div>
          )}

        {data.vertexColors && (
          <div className="ckd-field" onFocusCapture={() => onFocusSlot('stroke')}>
            <span>Stroke</span>
            <PaintField
              value={data.stroke?.paint ?? null}
              aria-label="Stroke"
              onChange={(next) => paint('stroke', next)}
            />
          </div>
        )}

        {showWidth && (
          <Field orientation="row" className="ckd-field" label="Width" output={widthEdit.shown.toFixed(0)}>
            <InlineRange
              value={widthEdit.shown}
              min={1}
              max={20}
              step={1}
              onValueInput={widthEdit.onInput}
              onValueChange={widthEdit.onChange}
              onValueCancel={widthEdit.onCancel}
            />
          </Field>
        )}

        {taper !== undefined && (
          <Field orientation="row" className="ckd-field" label="Taper" output={taperEdit.shown.toFixed(0)}>
            <InlineRange
              value={taperEdit.shown}
              min={1}
              max={40}
              step={1}
              onValueInput={taperEdit.onInput}
              onValueChange={taperEdit.onChange}
              onValueCancel={taperEdit.onCancel}
            />
          </Field>
        )}
      </div>
      <p className="ckd-panel-note">
        Double-click a shape to drag its anchors. Each chip of the fill and
        stroke pair opens its paint editor, and a gradient in the slot you last
        touched gets handles on the artwork.
        {stroke && !showWidth && node.id !== RIBBON && ' A pencil stroke\'s widths come from the pen\'s pressure, one per sample.'}
      </p>
    </div>
  );
}

/** A flat RGBA array as one tuple per anchor. */
function chunk(flat: number[]): [number, number, number, number][] {
  return Array.from({ length: Math.floor(flat.length / 4) }, (_, i) =>
    flat.slice(i * 4, i * 4 + 4) as [number, number, number, number]);
}
