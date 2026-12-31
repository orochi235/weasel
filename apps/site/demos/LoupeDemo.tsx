import { useEffect, useRef, useState } from 'react';
import { SceneCanvas, useScene } from '@weasel-js/core';
import type { RenderLayer, SceneCanvasApi } from '@weasel-js/core';
import { move, pick } from '@weasel-js/editing/presets';
import { createLoupe, type LoupeHandle, type LoupeMode } from '@weasel-js/hud';
import { useHud, useHudContribution } from '@weasel-js/hud/react';
import { solidFill } from '@weasel-js/paint';
import { useLatest } from '@weasel-js/react';
import type { DrawCommand } from '@weasel-js/renderer';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { Field } from '@weasel-js/ui/components/Field';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { SegmentedBar, type SegmentedBarItem } from '@weasel-js/ui/components/Segmented';
import { DemoStage } from './DemoStage';
import s from './LoupeDemo.module.css';

const ZOOM_STOPS = [2, 4, 8, 16];
const MODES: SegmentedBarItem<LoupeMode>[] = [{ value: 'vector', label: 'vector' }, { value: 'pixel', label: 'pixel' }];

/** Painted into the framebuffer, not just onto the CSS box behind it: pixel
 *  mode reads the framebuffer back, and a transparent one reads back as
 *  transparent — a see-through loupe. */
const PAPER = '#6a6a6a';

const block = (id: string, x: number, y: number, width: number, height: number, color: string) =>
  ({ id, x, y, width, height, fill: solidFill(color) });

const BLOCKS = [
  block('red', 120, 160, 60, 60, '#e0533d'),
  block('blue', 210, 160, 60, 60, '#4ea6ff'),
  block('green', 300, 160, 60, 60, '#7fd67f'),
  block('yellow', 390, 160, 60, 60, '#e8c33d'),
  block('violet', 150, 290, 40, 24, '#c77dff'),
  block('orange', 240, 286, 30, 30, '#ff9f43'),
];

/** Patch of alternating 1px rules. `tests/visual/loupe.spec.ts` aims into its
 *  center to tell NEAREST magnification from LINEAR; moving it moves the
 *  spec's aim point. */
const RULING = { x: 400, y: 280, size: 60 };

const line = (x: number, y: number, width: number, height: number, color: string): DrawCommand =>
  ({ kind: 'path', path: { kind: 'rect', x, y, width, height }, fill: solidFill(color) });

/** Fine detail worth magnifying: a hairline grid, and the ruling. */
const DETAIL: DrawCommand[] = [
  ...Array.from({ length: 41 }, (_, i) => line(i * 20, 0, 1, 800, '#3a3f4a')),
  ...Array.from({ length: 41 }, (_, i) => line(0, i * 20, 800, 1, '#3a3f4a')),
  ...Array.from({ length: 30 }, (_, i) => line(RULING.x + i * 2, RULING.y, 1, RULING.size, '#20242c')),
];
const detail: RenderLayer<unknown> = { id: 'loupe-demo-detail', label: 'Detail', draw: () => DETAIL };

export function LoupeDemo() {
  const ref = useRef<SceneCanvasApi>(null);
  const hud = useHud();
  const hudEntry = useHudContribution(hud, { font: 'sans-serif' });
  const loupeRef = useRef<LoupeHandle | null>(null);
  const [mode, setMode] = useState<LoupeMode>('vector');
  const [factor, setFactor] = useState(8);
  const [color, setColor] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  // Read when a loupe is built, so rebuilding for `editing` keeps these.
  const settings = useLatest({ mode, factor });
  const scene = useScene({ items: BLOCKS });

  useEffect(() => {
    const api = ref.current;
    if (!api?.surface) return;
    const loupe = createLoupe({
      hud,
      canvas: api.surface,
      input: api.element ?? api.surface,
      // The lens is a view on the canvas: it paints the canvas's own stack,
      // and with `interactive` a press inside it edits what it magnifies.
      views: api,
      interactive: editing,
      ...settings.current,
      requestRedraw: () => api.requestRedraw(),
      background: PAPER,
      // The lens has a mode switch and a zoom of its own, which the controls above follow.
      zoomStops: ZOOM_STOPS,
      onFactorChange: setFactor,
      onModeChange: setMode,
      onColorChange: setColor,
      onPick: setPicked,
    });
    loupeRef.current = loupe;
    api.requestRedraw();
    // The readouts belong to this loupe's aim; the next one reports its own.
    return () => { loupe.dispose(); loupeRef.current = null; setColor(null); setPicked(null); };
  }, [hud, editing, settings]);

  return (
    <div className="ckd-canvas-wrap">
      <div className="ckd-row">
        <SegmentedBar
          items={MODES}
          value={mode}
          onChange={(m) => { if (m) { setMode(m); loupeRef.current?.setMode(m); } }}
          aria-label="Loupe mode"
          size="sm"
        />
        <Field orientation="row" className="ckd-field" label="scale" output={<span className={s.factor}>{factor}×</span>}>
          <InlineRange min={ZOOM_STOPS[0]} max={ZOOM_STOPS.at(-1)} step={1} value={factor}
            onChange={(e) => {
              const f = Number(e.target.value);
              setFactor(f); loupeRef.current?.setFactor(f);
            }} />
        </Field>
        <Checkbox isSelected={editing} onChange={setEditing}>edit through the lens</Checkbox>
        <span className={`ckd-hint ${s.color}`}>under the aim point: {color ?? '—'}</span>
        <span className="ckd-hint">clicked: {picked ?? '—'}</span>
      </div>
      <DemoStage width={600} height={400}>
        <SceneCanvas
          ref={ref}
          className="ckd-canvas"
          features={[pick, move]}
          scene={scene}
          backgroundFill={{ color: PAPER }}
          ambient={[hudEntry]}
          layers={{ detail: { layer: detail, before: 'scene' } }}
        />
      </DemoStage>
    </div>
  );
}
