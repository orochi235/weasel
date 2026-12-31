import { useEffect, useState, useSyncExternalStore } from 'react';
import { SceneCanvas, asNodeId, useScene } from '@weasel-js/core';
import type { View } from '@weasel-js/core';
import { OUTLINE_MIN_SCREEN_PX } from '@weasel-js/core/renderer';
import {
  glyphGeneration, outlineStatus, registerCanvasFont, registerFontOutlines, subscribeGlyphReady,
} from '@weasel-js/font';
import { solid } from '@weasel-js/paint';
import type { Stroke } from '@weasel-js/paint';
import { createTextPreset, type TextNodeData } from '@weasel-js/text-tools';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { Field } from '@weasel-js/ui/components/Field';
import css from './TextOutlinesDemo.module.css';
import { DemoStage } from './DemoStage';

const TEXT = createTextPreset({ editor: false });

/**
 * Loaded twice under one family name, so both tiers draw the same typeface: as a CSS `FontFace`,
 * which the canvas-SDF tier rasterizes through `fillText`, and as outline bytes.
 */
const INTER_TTF = `${import.meta.env.BASE_URL}inter/inter.ttf`;
const FAMILY = 'Weasel Outline Demo';

/**
 * Load the face into the document, and only then enroll the family in the canvas-SDF tier, so nothing
 * is baked from a stand-in face. Returns the cleanup that takes both back out; a load that settles
 * after it registers nothing.
 */
function holdDemoFace(): () => void {
  let live = true;
  let release: (() => void) | undefined;
  new FontFace(FAMILY, `url(${INTER_TTF})`).load().then((face) => {
    if (!live) return;
    document.fonts.add(face);
    const off = registerCanvasFont(FAMILY);
    release = () => { off(); document.fonts.delete(face); };
  }, (err: unknown) => {
    if (live) console.warn(`[TextOutlinesDemo] ${FAMILY} did not load`, err);
  });
  return () => { live = false; release?.(); };
}

/** A width in world units, which does not scale with the type: a hairline on the 96px line, a slab on the 13px one. */
const DEMO_STROKE: Stroke = { paint: solid('#c0392b'), width: 2, join: 'round' };

export const NODES = [
  { id: 'a', text: 'Ramble 96', size: 96, y: 24, h: 130 },
  { id: 'b', text: 'Handgloves at 28', size: 28, y: 170, h: 44 },
  { id: 'c', text: 'Handgloves at 13', size: 13, y: 228, h: 24 },
].map((n) => ({
  id: asNodeId(n.id),
  kind: 'mark' as const,
  layer: 'default' as const,
  pose: { x: 20, y: n.y, width: 560, height: n.h },
  data: { text: n.text, style: { fontSize: n.size, fontFamily: FAMILY }, fill: { paint: solid('#1a1a1a') } },
}));

/** The zoom slider's range. */
export const ZOOM = { min: 1, max: 8, step: 0.25 } as const;

/** Where the 13px line starts, at its vertical middle: the zoom holds it in place, so the small lines stay on the stage as they grow past the threshold. */
const ANCHOR = { x: 20, y: 240 };

/** The view at `zoom`, keeping {@link ANCHOR} at the screen point it has at 1×. */
export function outlineView(zoom: number): View {
  return { x: ANCHOR.x - ANCHOR.x / zoom, y: ANCHOR.y - ANCHOR.y / zoom, scale: { x: zoom, y: zoom } };
}

export function TextOutlinesDemo() {
  const scene = useScene<TextNodeData, 'default'>({
    systemLayers: [{ id: 'default' }],
    initial: NODES,
  });
  const [outlines, setOutlines] = useState(true);
  const [stroked, setStroked] = useState(false);
  const [filled, setFilled] = useState(true);
  const [zoom, setZoom] = useState(1);

  useEffect(holdDemoFace, []);

  // Paint is the node's, not the style's. `null` is an explicit no-fill, the
  // same value every other node kind reads.
  useEffect(() => {
    scene.untracked(() => {
      for (const n of NODES) {
        scene.update(n.id, { data: { ...n.data, fill: filled ? n.data.fill : null, stroke: stroked ? DEMO_STROKE : undefined } });
      }
    });
  }, [scene, stroked, filled]);

  useEffect(() => (outlines ? registerFontOutlines(FAMILY, { weight: 400, style: 'normal' }, INTER_TTF) : undefined), [outlines]);
  // Fires as the face's file is read or fails to be, which is what the readout shows.
  useSyncExternalStore(subscribeGlyphReady, glyphGeneration);
  const loaded = outlineStatus(FAMILY);
  const status = !outlines ? 'off' : loaded === 'ready' || loaded === 'failed' ? loaded : 'loading';

  return (
    <div>
      <div className={css.controls}>
        <Checkbox isSelected={outlines} data-testid="outline-toggle" onChange={setOutlines}>Outline tier</Checkbox>
        <Checkbox isSelected={stroked} data-testid="stroke-toggle" onChange={setStroked}>Stroke</Checkbox>
        <Checkbox isSelected={filled} data-testid="fill-toggle" onChange={setFilled}>Fill</Checkbox>
        <Field orientation="row" label="Zoom" output={`${zoom.toFixed(2)}×`}>
          <InlineRange
            className={css.zoom}
            min={ZOOM.min}
            max={ZOOM.max}
            step={ZOOM.step}
            value={zoom}
            data-testid="outline-zoom"
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </Field>
        <span data-testid="outline-status" className={css.status}>
          Outlines: {status}. Used from {OUTLINE_MIN_SCREEN_PX} px on screen, and for any stroke.
        </span>
      </div>
      <DemoStage width={600} height={300}>
        <SceneCanvas
          className="ckd-canvas"
          backgroundFill={{ color: '#ffffff' }}
          scene={scene}
          features={[TEXT]}
          view={outlineView(zoom)}
        />
      </DemoStage>
    </div>
  );
}
