import { useEffect, useState, useSyncExternalStore } from 'react';
import { SceneCanvas, asNodeId, useScene } from '@weasel-js/core';
import {
  glyphGeneration, registerCanvasFont, resolveFontVariant, setFontFallbackPolicy, subscribeGlyphReady,
  type FontFallbackPolicy, type ResolveResult,
} from '@weasel-js/font';
import { solid } from '@weasel-js/paint';
import { createTextPreset, type TextNodeData } from '@weasel-js/text-tools';
import { Field } from '@weasel-js/ui/components/Field';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import s from './FontFallbackDemo.module.css';
import { DemoStage } from './DemoStage';

const W = 520;
const ROW = 60;
const TEXT = createTextPreset({ editor: false });

/** A family the browser has but no atlas was baked for. */
const CANVAS_FAMILY = 'Georgia';

/** One family per way the resolver can answer. `sans-serif` is the baked
 *  Inter atlas the site registers at startup. */
const ROWS = [
  { family: 'sans-serif', how: 'baked atlas (registerFont)' },
  { family: CANVAS_FAMILY, how: 'registerCanvasFont' },
  { family: 'Courier New', how: 'never registered' },
];

const POLICIES: { value: FontFallbackPolicy; label: string }[] = [
  { value: 'substitute', label: 'substitute' },
  { value: 'canvas', label: 'canvas' },
  { value: 'none', label: 'none' },
];

const NODES = ROWS.map((r, i) => ({
  kind: 'mark' as const,
  layer: 'default' as const,
  id: asNodeId(r.family),
  pose: { x: 16, y: 12 + i * ROW, width: W - 32, height: 44 },
  data: { text: 'Hamburgefonstiv 0123', style: { fontSize: 32, fontFamily: r.family }, fill: { paint: solid('#1c1c1c') } },
}));

/** Where a family's glyphs come from, in the words the readout shows. */
function tierOf(r: ResolveResult): string {
  if (r.entry) return 'baked atlas';
  if (r.source === 'canvas') return 'rasterized by the browser';
  if (r.source === 'outline') return 'font outlines';
  return 'nothing';
}

export function FontFallbackDemo() {
  const scene = useScene<TextNodeData, 'default'>({ systemLayers: [{ id: 'default' }], initial: NODES });
  const [policy, setPolicy] = useState<FontFallbackPolicy>('substitute');

  // The enrollment and the policy are both process-wide, and every other demo resolves through
  // them too, so put them back on the way out.
  useEffect(() => registerCanvasFont(CANVAS_FAMILY), []);
  useEffect(() => {
    setFontFallbackPolicy(policy);
    return () => setFontFallbackPolicy('substitute');
  }, [policy]);

  // Re-read the resolutions whenever what a family resolves to changes: a
  // policy switch, an enrollment, or the atlas finishing its load.
  useSyncExternalStore(subscribeGlyphReady, glyphGeneration);

  return (
    <div className={s.demo}>
      <Field orientation="row" className={s.controls} label="Unregistered families">
        <SegmentedBar
          items={POLICIES}
          value={policy}
          onChange={(v) => v && setPolicy(v)}
          size="sm"
        />
      </Field>
      <DemoStage width={W} height={ROW * ROWS.length + 12}>
        <SceneCanvas className="ckd-canvas" scene={scene} features={[TEXT]} />
      </DemoStage>
      <table className={s.readout}>
        <thead>
          <tr><th>Requested</th><th>Set up with</th><th>Drawn from</th></tr>
        </thead>
        <tbody>
          {ROWS.map((row) => {
            const r = resolveFontVariant(row.family, 400, 'normal');
            return (
              <tr key={row.family}>
                <td>{row.family}</td>
                <td>{row.how}</td>
                <td>
                  {tierOf(r)}
                  {r.substituted && <span className={s.swap}> of {r.substituted.resolved}</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
