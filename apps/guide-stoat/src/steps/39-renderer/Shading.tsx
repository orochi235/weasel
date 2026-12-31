import { useMemo, useState } from 'react';
import { SceneCanvas, WeaselProvider, placedPagesOf } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import * as presets from '@weasel-js/editing/presets';
import { ThemeProvider, useColorHex } from '@weasel-js/theme/react';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Field } from '@weasel-js/ui/components/Field';
import { Slider } from '@weasel-js/ui/components/Slider';
import { createFirstScene } from '../36-large/document';
import { ICONS } from '../36-large/icons';
import { stoatPreset } from '../36-large/preset';
import { stoatTheme } from '../31-themes/theme';
import { BACKGROUND_PROGRAM, BACKGROUND_TOKENS, DOTS, backgroundUniforms, createBackgroundLayer } from './background';
import { SHADOW, createShadowedPaperLayer } from './shadow';
import './Shading.css';

/** Where the view opens: 100%, with the first page's corner 40 CSS pixels in from the canvas's. */
export const START: View = { x: -40, y: -40, scale: { x: 1, y: 1 } };
/** The canvas's height in CSS pixels. Its width is the example's. */
const CANVAS_HEIGHT = 380;
/** Every kit behavior, and Stoat's own, with its painters, box tool, and labels. */
const FEATURES = [presets.draw, stoatPreset];
/** Compiled before the first frame that draws with it, rather than on that frame. */
const SHADERS = [BACKGROUND_PROGRAM];
/** The paper's color. It is the document's, as a box's fill is, so no theme changes it. */
const PAPER = '#ffffff';

/** Colors read from the theme, as CSS colors a canvas can paint. */
export interface ShadingColors {
  ground: string;
  dot: string;
  shadow: string;
}

/** The colors the example paints from the theme: the background's ground and dots, and the shadow. A canvas paints
 *  values, so each is read as one. A token the theme lacks paints nothing, and the canvas's own background shows. */
export function useShadingColors(): ShadingColors {
  const hex = useColorHex();
  return {
    ground: hex({ ref: BACKGROUND_TOKENS.ground }) ?? 'transparent',
    dot: hex({ ref: BACKGROUND_TOKENS.dot }) ?? 'transparent',
    shadow: hex({ ref: 'shadow' }) ?? 'transparent',
  };
}

/** Stoat's theme, followed in the system's color mode, and the kit's providers with Stoat's glyphs, above the app. */
export function Shading() {
  return (
    <ThemeProvider theme={stoatTheme} selection={{ mode: 'auto' }} className="shading">
      <WeaselProvider icons={ICONS}><ShadingCanvas /></WeaselProvider>
    </ThemeProvider>
  );
}

// --8<-- [start:shading-canvas]
function ShadingCanvas() {
  // Stoat's first document, made new on each visit: the example keeps no session.
  const [scene] = useState(createFirstScene);
  // Read once: nothing in the example adds, removes, or moves a page.
  const [pages] = useState(() => placedPagesOf(scene));
  const [softness, setSoftness] = useState(SHADOW.softness);
  const [spacing, setSpacing] = useState(DOTS.spacing);
  const { ground, dot, shadow } = useShadingColors();
  // Each layer is built again when a value it draws with changes: a slider, or the theme's mode.
  const paper = useMemo(
    () => createShadowedPaperLayer(pages, PAPER, { ...SHADOW, softness }, shadow),
    [pages, softness, shadow],
  );
  const background = useMemo(
    () => createBackgroundLayer(backgroundUniforms(ground, dot, { ...DOTS, spacing })),
    [ground, dot, spacing],
  );
  // --8<-- [end:shading-canvas]
  return (
    <>
      <Bar label="Shading" wrap>
        <Field orientation="row" label="Shadow softness">
          <Slider
            className="shading-slider"
            min={0} max={24} step={1}
            thumbs={[{ value: softness, valueText: `${softness} pixels` }]}
            onInput={([thumb]) => setSoftness(thumb.value)}
            onChange={([thumb]) => setSoftness(thumb.value)}
          />
        </Field>
        <Field orientation="row" label="Dot spacing">
          <Slider
            className="shading-slider"
            min={8} max={64} step={4}
            thumbs={[{ value: spacing, valueText: `${spacing} units` }]}
            onInput={([thumb]) => setSpacing(thumb.value)}
            onChange={([thumb]) => setSpacing(thumb.value)}
          />
        </Field>
      </Bar>
      {/* Positioned: the text editor mounts its overlay here, over the label being edited. */}
      <section className="shading-stage" aria-label="Document">
        {/* No width: the canvas fills the example. The background goes under the paper, and the paper under the
            scene. */}
        {/* --8<-- [start:scene-canvas] */}
        <SceneCanvas
          className="shading-canvas"
          height={CANVAS_HEIGHT}
          scene={scene}
          features={FEATURES}
          shaders={SHADERS}
          layers={{
            background: { layer: background, before: 'page' },
            page: { layer: paper, before: 'scene' },
          }}
          defaultView={START}
        />
        {/* --8<-- [end:scene-canvas] */}
      </section>
    </>
  );
}
