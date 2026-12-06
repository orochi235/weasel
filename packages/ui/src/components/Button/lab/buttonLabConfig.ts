import type { CSSProperties } from 'react';
import { DEG_TO_RAD } from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';

/** The weights the lab offers. */
export const BUTTON_LAB_WEIGHTS = ['200', '300', '350', '400', '500', '600'] as const;

/** The knobs the button lab reads. */
export interface ButtonLabConfig {
  target: 'segmented' | 'button';
  variant: 'confirm' | 'solid' | 'ghost';
  label: string;
  /** The theme's accent, previewed under the glass; never exported. */
  accent: string;
  /** `radius` is a percentage of the height. */
  shape: { radius: number; height: number; padx: number; fontsize: number; fontweight: (typeof BUTTON_LAB_WEIGHTS)[number] };
  body: { topAlpha: number; upperAlpha: number; equator: number; equatorSpread: number; equatorTint: number; baseTint: number; blur: number; saturate: number };
  /** `end` is how far down the face the gloss reaches, as a percentage of its height. */
  gloss: { top: number; mid: number; end: number };
  depth: {
    rim: number; dropNear: number; dropFar: number; insetHi: number; insetLo: number;
    textShadow: number; textInset: number; textInsetAngle: number; textInsetDist: number;
  };
  view: { zoom: number; backdrop: 'panel' | 'glass' | 'gradient' | 'photo' | 'grid' };
}

/** Every knob at the button that ships in the default theme: what the story's schema starts from, and what an export
 *  is measured against. */
export const BUTTON_LAB_DEFAULTS: ButtonLabConfig = {
  target: 'segmented',
  variant: 'confirm',
  label: 'Continue',
  accent: '#5b63c9',
  shape: { radius: 10, height: 28, padx: 12, fontsize: 15, fontweight: '350' },
  body: { topAlpha: 45, upperAlpha: 70, equator: 52, equatorSpread: 12, equatorTint: 95, baseTint: 70, blur: 6, saturate: 1.3 },
  gloss: { top: 0.42, mid: 0.12, end: 50 },
  depth: {
    rim: 0.22, dropNear: 0.3, dropFar: 0.18, insetHi: 0.42, insetLo: 0.3,
    textShadow: 0.35, textInset: 0.55, textInsetAngle: 180, textInsetDist: 1,
  },
  view: { zoom: 2, backdrop: 'photo' },
};

/** Set for the preview only: the theme owns them, so pasting one into the stylesheet would override it. */
const PREVIEW_ONLY = new Set(['--wzl-accent', '--wzl-gloss']);

// `+ 0` turns a rounded -0 into 0, which `toFixed` would write as `-0.00`.
const px2 = (n: number) => `${(Math.round(n * 100) / 100 + 0).toFixed(2)}px`;
// Compass angle: 0° up, 90° right, 180° down, as a CSS gradient reads one.
const insetAngle = (c: ButtonLabConfig) => c.depth.textInsetAngle * DEG_TO_RAD;

/** Each custom property the lab sets, the knob that sets it (its config path), and its value. */
const KNOB_VARS: readonly { path: string; prop: string; value: (c: ButtonLabConfig) => string }[] = [
  { path: 'accent', prop: '--wzl-accent', value: (c) => c.accent },
  // The lab tunes the glass, which the default theme leaves off.
  { path: 'accent', prop: '--wzl-gloss', value: () => '1' },
  { path: 'shape.radius', prop: '--wzl-button-radius', value: (c) => `calc(var(--btn-height) * ${c.shape.radius / 100})` },
  { path: 'shape.height', prop: '--wzl-button-h', value: (c) => `${c.shape.height}px` },
  { path: 'shape.padx', prop: '--wzl-button-pad-x', value: (c) => `${c.shape.padx}px` },
  { path: 'shape.fontsize', prop: '--wzl-field-font-size', value: (c) => `${c.shape.fontsize}px` },
  { path: 'shape.fontweight', prop: '--wzl-button-font-weight', value: (c) => c.shape.fontweight },
  { path: 'body.topAlpha', prop: '--btn-top-alpha', value: (c) => `${c.body.topAlpha}%` },
  { path: 'body.upperAlpha', prop: '--btn-upper-alpha', value: (c) => `${c.body.upperAlpha}%` },
  { path: 'body.equator', prop: '--btn-equator', value: (c) => `${c.body.equator}%` },
  { path: 'body.equatorSpread', prop: '--btn-equator-spread', value: (c) => `${c.body.equatorSpread}%` },
  { path: 'body.equatorTint', prop: '--btn-equator-tint', value: (c) => `${c.body.equatorTint}%` },
  { path: 'body.baseTint', prop: '--btn-base-tint', value: (c) => `${c.body.baseTint}%` },
  { path: 'body.blur', prop: '--btn-blur', value: (c) => `${c.body.blur}px` },
  { path: 'body.saturate', prop: '--btn-saturate', value: (c) => String(c.body.saturate) },
  { path: 'gloss.top', prop: '--btn-gloss-top', value: (c) => String(c.gloss.top) },
  { path: 'gloss.mid', prop: '--btn-gloss-mid', value: (c) => String(c.gloss.mid) },
  { path: 'gloss.end', prop: '--btn-gloss-bottom', value: (c) => `${100 - c.gloss.end}%` },
  { path: 'depth.rim', prop: '--btn-rim', value: (c) => String(c.depth.rim) },
  { path: 'depth.dropNear', prop: '--btn-drop-near', value: (c) => String(c.depth.dropNear) },
  { path: 'depth.dropFar', prop: '--btn-drop-far', value: (c) => String(c.depth.dropFar) },
  { path: 'depth.insetHi', prop: '--btn-inset-hi', value: (c) => String(c.depth.insetHi) },
  { path: 'depth.insetLo', prop: '--btn-inset-lo', value: (c) => String(c.depth.insetLo) },
  { path: 'depth.textShadow', prop: '--btn-text-shadow', value: (c) => String(c.depth.textShadow) },
  { path: 'depth.textInset', prop: '--btn-text-inset', value: (c) => String(c.depth.textInset) },
  { path: 'depth.textInsetAngle', prop: '--btn-text-inset-x', value: (c) => px2(Math.sin(insetAngle(c)) * c.depth.textInsetDist) },
  { path: 'depth.textInsetAngle', prop: '--btn-text-inset-y', value: (c) => px2(-Math.cos(insetAngle(c)) * c.depth.textInsetDist) },
];

/** The custom properties `Button.module.css` reads, as the lab's knobs set them. The shape goes through the button's
 *  theme hooks, which the `.size_*` rules read, rather than the `--btn-*` values those rules set. */
export function buttonVarsOf(c: ButtonLabConfig): Record<string, string> {
  return Object.fromEntries(KNOB_VARS.map(({ prop, value }) => [prop, value(c)]));
}

/** What the lab previews: a segmented bar, or a button of one variant. */
type Look = 'segmented' | ButtonLabConfig['variant'];

/** The knobs (config paths, or a group's path for all of it) each look draws nothing from. A segmented bar keeps its
 *  own label, variant, radius, padding, and weight; a neutral solid body is drained of the accent the tint knobs
 *  mix; a ghost has no glass at all. */
const UNREAD: Record<Look, readonly string[]> = {
  segmented: ['variant', 'label', 'shape.radius', 'shape.padx', 'shape.fontweight'],
  confirm: [],
  solid: ['body.topAlpha', 'body.upperAlpha', 'body.equatorTint', 'body.baseTint'],
  ghost: ['body', 'gloss', 'depth'],
};

/** Whether the look `c` previews reads the knob at `path`: the lab disables one it does not, and exports nothing for it. */
export function knobReads(c: ButtonLabConfig, path: string): boolean {
  const look: Look = c.target === 'segmented' ? 'segmented' : c.variant;
  return !UNREAD[look].some((u) => path === u || path.startsWith(`${u}.`));
}

/** Where a shape hook's tuned value ships. Set on `.button`, the hook would size every button at the md size the lab
 *  tunes and override the theme's own hook, so it ships as md's `--btn-*` value with the hook still read first. */
const SHIPS_AS: Record<string, { rule: '.button' | '.size_md'; prop: string; hooked: boolean }> = {
  '--wzl-button-radius': { rule: '.button', prop: '--btn-radius', hooked: true },
  '--wzl-button-font-weight': { rule: '.button', prop: '--btn-fontweight', hooked: true },
  '--wzl-button-h': { rule: '.size_md', prop: '--btn-height', hooked: true },
  '--wzl-button-pad-x': { rule: '.size_md', prop: '--btn-padx', hooked: true },
  '--wzl-field-font-size': { rule: '.size_md', prop: '--btn-fontsize', hooked: false },
};

/** The declarations to change in `Button.module.css` to ship the tuned look: each property that differs from what
 *  ships and the previewed look reads, under the rule it goes in, replacing the declaration of that name there. The accent
 *  is the theme's, previewed but not exported. */
export function exportDeltas(c: ButtonLabConfig): string {
  const now = buttonVarsOf(c);
  const was = buttonVarsOf(BUTTON_LAB_DEFAULTS);
  const rules: Record<'.button' | '.size_md', string[]> = { '.button': [], '.size_md': [] };
  for (const { path, prop: k } of KNOB_VARS) {
    if (PREVIEW_ONLY.has(k) || now[k] === getOwn(was, k) || !knobReads(c, path)) continue;
    const to = getOwn(SHIPS_AS, k);
    const value = to?.hooked ? `var(${k}, ${now[k]})` : now[k];
    rules[to?.rule ?? '.button'].push(`  ${to?.prop ?? k}: ${value};`);
  }
  const blocks = Object.entries(rules).filter(([, lines]) => lines.length > 0)
    .map(([rule, lines]) => `${rule} {\n${lines.sort().join('\n')}\n}`);
  return blocks.length === 0 ? '/* No deltas: every knob is at what ships. */' : blocks.join('\n');
}

/** The vars as a style: they are knob values, which no class can hold. */
export const asStyle = (vars: Record<string, string>): CSSProperties => vars as CSSProperties;
