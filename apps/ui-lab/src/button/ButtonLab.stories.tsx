import { f, meta, story } from '@weasel-js/forge';
import { BUTTON_LAB_DEFAULTS as D, BUTTON_LAB_WEIGHTS, knobReads, type ButtonLabConfig } from './buttonLabConfig';
import { ButtonLabView } from './ButtonLabView';

export default meta({ title: 'ui/Button', layout: 'fullscreen', tags: ['lab'] });

/** Enabled while the previewed look reads the knob at `path`. */
const readBy = (path: string) => (c: Record<string, unknown>) => knobReads(c as unknown as ButtonLabConfig, path);
const knob = (path: string, def: number, min: number, max: number, step: number) =>
  f.number(def).range(min, max).step(step).enableIf(readBy(path));

/** The glass look's custom properties, tuned live on a button or a segmented bar against a chosen backdrop, with the
 *  rule that ships the tuned look as the default. */
export const Lab = story({
  config: f.schema({
    target: f.enum(D.target, ['segmented', 'button']).radio().label('Component'),
    variant: f.enum(D.variant, ['confirm', 'solid', 'ghost']).radio().label('Variant').enableIf(readBy('variant')),
    label: f.string(D.label).label('Label').enableIf(readBy('label')),
    accent: f.color(D.accent).label('Accent').enableIf(readBy('accent')),
    shape: f.group({
      radius: knob('shape.radius', D.shape.radius, 0, 50, 1).suffix('% of height').label('Radius'),
      height: knob('shape.height', D.shape.height, 16, 64, 1).suffix('px').label('Height'),
      padx: knob('shape.padx', D.shape.padx, 0, 32, 1).suffix('px').label('Pad x'),
      fontsize: knob('shape.fontsize', D.shape.fontsize, 10, 24, 0.5).suffix('px').label('Font size'),
      fontweight: f.enum(D.shape.fontweight, BUTTON_LAB_WEIGHTS).radio().label('Weight').enableIf(readBy('shape.fontweight')),
    }).label('Shape & type'),
    body: f.group({
      topAlpha: knob('body.topAlpha', D.body.topAlpha, 0, 100, 1).suffix('%').label('Top α'),
      upperAlpha: knob('body.upperAlpha', D.body.upperAlpha, 0, 100, 1).suffix('%').label('Upper α'),
      equator: knob('body.equator', D.body.equator, 15, 85, 1).suffix('%').label('Equator y'),
      equatorSpread: knob('body.equatorSpread', D.body.equatorSpread, 1, 40, 1).suffix('%').label('Equator soft'),
      equatorTint: knob('body.equatorTint', D.body.equatorTint, 50, 100, 1).suffix('%').label('Equator tint'),
      baseTint: knob('body.baseTint', D.body.baseTint, 20, 100, 1).suffix('%').label('Base tint'),
      blur: knob('body.blur', D.body.blur, 0, 20, 0.5).suffix('px').label('Blur'),
      saturate: knob('body.saturate', D.body.saturate, 0.5, 2.5, 0.05).label('Saturate'),
    }).label('Glass body'),
    gloss: f.group({
      top: knob('gloss.top', D.gloss.top, 0, 1, 0.02).label('Top α'),
      mid: knob('gloss.mid', D.gloss.mid, 0, 1, 0.02).label('Mid α'),
      end: knob('gloss.end', D.gloss.end, 10, 100, 1).suffix('%').label('Ends at'),
    }).label('Specular gloss'),
    depth: f.group({
      rim: knob('depth.rim', D.depth.rim, 0, 0.8, 0.02).label('Rim'),
      dropNear: knob('depth.dropNear', D.depth.dropNear, 0, 0.8, 0.02).label('Drop near'),
      dropFar: knob('depth.dropFar', D.depth.dropFar, 0, 0.8, 0.02).label('Drop far'),
      insetHi: knob('depth.insetHi', D.depth.insetHi, 0, 1, 0.02).label('Inset top'),
      insetLo: knob('depth.insetLo', D.depth.insetLo, 0, 1, 0.02).label('Inset bottom'),
      textShadow: knob('depth.textShadow', D.depth.textShadow, 0, 1, 0.02).label('Text shadow'),
      textInset: knob('depth.textInset', D.depth.textInset, 0, 1, 0.02).label('Text inset α'),
      textInsetAngle: knob('depth.textInsetAngle', D.depth.textInsetAngle, 0, 360, 1).suffix('°').label('Text inset angle'),
      textInsetDist: knob('depth.textInsetDist', D.depth.textInsetDist, 0, 4, 0.25).suffix('px').label('Text inset distance'),
    }).label('3D depth'),
    view: f.group({
      zoom: knob('view.zoom', D.view.zoom, 1, 6, 0.1).suffix('×').label('Zoom'),
      backdrop: f.enum(D.view.backdrop, ['panel', 'glass', 'gradient', 'photo', 'grid']).radio().label('Behind'),
    }).label('View'),
  }),
  render: ({ config }) => <ButtonLabView config={config as ButtonLabConfig} />,
});
