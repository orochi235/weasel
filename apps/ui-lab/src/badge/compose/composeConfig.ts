import { type ConfigSchema, f } from '@weasel-js/labkit';
import { createElement, type CSSProperties } from 'react';
import {
  BADGE_BASES, BADGE_LOOKS, type BadgeBase, type BadgeInsets, type BadgeLook, type BadgeVariant, lookProps,
} from '@weasel-js/ui/components/Badge';
import { baseParams, SPLINE_CURVE, SPLINE_CURVE_DEFAULTS, type SplineCurve } from '../baseParams';
import { effectSpecs, knownEffects, type LabEffect } from '../effects';
import { badgeParams, type Params } from '../params';
import { effectsRenderer } from './EffectsRow';
import { splineRenderer } from './SplineRow';
import type { PrefValueBase } from '@weasel-js/prefs';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds {
    'badge-effects': PrefValueBase<'badge-effects', LabEffect[]>;
    'badge-insets': PrefValueBase<'badge-insets', BadgeInsets | null>;
  }
}

export const BASE_PARAMS = baseParams(f.custom('badge-spline', SPLINE_CURVE_DEFAULTS).block().render(splineRenderer));

export type LabCaps = 'normal' | 'small-caps' | 'all-small-caps';

/**
 * What a composed badge is: its base, every base's params (each keeps its own), the effect stack, and the insets in
 * place of the base's own, set by a preset that mirrors a named Badge shape and `null` otherwise.
 */
export interface ComposeShape {
  base: BadgeBase;
  params: Record<BadgeBase, Params>;
  effects: LabEffect[];
  insets: BadgeInsets | null;
}

export interface ComposeConfig {
  shape: ComposeShape;
  look: {
    variant: BadgeVariant;
    look: BadgeLook;
    tint: string;
    bloat: number;
    size: 'sm' | 'md';
    label: string;
    crawl: boolean;
    crawlSpeed: number;
    labelX: number;
    labelY: number;
  };
  type: { font: string; sizeDelta: number; bold: boolean; italic: boolean; caps: LabCaps };
  padding: { top: number; right: number; bottom: number; left: number; linkX: boolean; linkY: boolean };
}

const FONTS = [
  { value: 'inherit', label: 'inherit' },
  { value: 'system-ui, sans-serif', label: 'system' },
  { value: 'Helvetica, Arial, sans-serif', label: 'sans' },
  { value: "Georgia, 'Times New Roman', serif", label: 'serif' },
  { value: 'ui-monospace, SFMono-Regular, Menlo, monospace', label: 'mono' },
  { value: "'Helvetica Neue Condensed', 'Arial Narrow', sans-serif", label: 'cond' },
];

const shape = f.group({
  base: f.enum<BadgeBase>('rounded-rect', BADGE_BASES),
  params: f.group(Object.fromEntries(BADGE_BASES.map((base) => [
    base,
    f.group(BASE_PARAMS[base]).label(base).showIf({ path: 'shape.base', is: base }),
  ]))),
  effects: f.custom('badge-effects', []).block().render(effectsRenderer),
  insets: f.custom('badge-insets', null).hidden(),
}).section('Shape');

const look = f.group({
  variant: f.enum<BadgeVariant>('solid', ['outline', 'solid', 'subtle']),
  look: f.enum<BadgeLook>('high', [...BADGE_LOOKS, 'tint']),
  tint: f.color('#7fb069').showIf({ path: 'look.look', is: 'tint' }),
  bloat: f.number(0).range(-10, 20).step(0.25),
  size: f.enum('sm', ['sm', 'md']),
  label: f.string('COMPOSE'),
  crawl: f.boolean(false),
  crawlSpeed: f.number(0.2).range(-2, 2).step(0.05).enableIf({ path: 'look.crawl', is: true }),
  labelX: f.number(0).range(-30, 30).step(0.5).label('Label X'),
  labelY: f.number(0).range(-30, 30).step(0.5).label('Label Y'),
}).section('Appearance');

const type = f.group({
  font: f.enum('inherit', FONTS),
  sizeDelta: f.number(0).range(-6, 24).step(0.5).label('Size Δ'),
  bold: f.boolean(false),
  italic: f.boolean(false),
  caps: f.enum<LabCaps>('normal', ['normal', 'small-caps', 'all-small-caps']),
}).section('Type');

// A linked axis draws its leading side (top, left) on both and hides the other's row.
const padding = f.group({
  linkY: f.boolean(true).label('Link top and bottom'),
  linkX: f.boolean(true).label('Link left and right'),
  top: f.number(1).range(0, 40).step(0.5),
  bottom: f.number(1).range(0, 40).step(0.5).showIf({ path: 'padding.linkY', is: false }),
  left: f.number(6).range(0, 40).step(0.5),
  right: f.number(6).range(0, 40).step(0.5).showIf({ path: 'padding.linkX', is: false }),
}).section('Padding');

export const composeConfig = f.schema({ shape, look, type, padding }) as unknown as ConfigSchema<ComposeConfig>;

/**
 * A stored compose config with each effect this build no longer has dropped from its stack, so a stack saved before
 * a rename still opens; `stored` itself when it drops none.
 */
export function migrateComposeConfig(stored: unknown): unknown {
  const shape = (stored as { shape?: unknown } | null)?.shape as { effects?: unknown } | null | undefined;
  if (!shape || !Array.isArray(shape.effects)) return stored;
  const effects = knownEffects(shape.effects);
  return effects === shape.effects ? stored : { ...(stored as object), shape: { ...shape, effects } };
}

/** The chosen base's params as `<Badge baseParams>` takes them, a spline base's curve spread among the rest. */
export function composedBaseParams(shape: Pick<ComposeShape, 'base' | 'params'>): Params {
  const { [SPLINE_CURVE]: curve, ...rest } = shape.params[shape.base] ?? {};
  const flat = curve && typeof curve === 'object' ? { ...rest, ...(curve as SplineCurve) } : rest;
  return badgeParams(BASE_PARAMS[shape.base], flat);
}

/** The `<Badge>` props that draw `shape`: its base, that base's params, the effects that are on, and its insets. */
export function composedShapeProps(shape: ComposeShape) {
  return {
    base: shape.base,
    baseParams: composedBaseParams(shape) as never,
    effects: effectSpecs(shape.effects),
    ...(shape.insets && { insets: shape.insets }),
  };
}

/**
 * Every `<Badge>` prop, children included, that draws `config`: what the stage draws, and each preset's thumbnail with
 * the preset's shape in place of the stage's, so a thumbnail draws what loading its preset puts on the stage.
 */
export function composedBadgeProps(config: ComposeConfig) {
  const { shape, look } = config;
  return {
    ...composedShapeProps(shape),
    ...lookProps(look.look, look.tint),
    variant: look.variant,
    bloat: look.bloat,
    size: look.size,
    padding: composedPadding(config.padding),
    crawl: look.crawl ? look.crawlSpeed : undefined,
    children: createElement('span', { style: composedLabelStyle(config) }, look.label),
  };
}

/** The padding as `<Badge padding>` takes it, a linked axis drawing its leading side on both. */
export function composedPadding({ top, right, bottom, left, linkX, linkY }: ComposeConfig['padding']): string {
  return `${top}px ${linkX ? left : right}px ${linkY ? top : bottom}px ${left}px`;
}

/**
 * The label's dragged offset and type settings as its inline style, holding only what is set: what the stage's label
 * and the copied JSX's both take. Both vary per edit, so the label takes them inline rather than from a class.
 */
export function composedLabelStyle({ look, type }: Pick<ComposeConfig, 'look' | 'type'>): CSSProperties {
  const style: CSSProperties = {};
  if (look.labelX !== 0 || look.labelY !== 0) {
    // An inline box ignores a transform, so only a moved label lays out as an inline block.
    style.display = 'inline-block';
    style.transform = `translate(${look.labelX}px, ${look.labelY}px)`;
  }
  if (type.font !== 'inherit') style.fontFamily = type.font;
  if (type.sizeDelta !== 0) style.fontSize = `calc(1em + ${type.sizeDelta}px)`;
  if (type.bold) style.fontWeight = 700;
  if (type.italic) style.fontStyle = 'italic';
  if (type.caps !== 'normal') {
    style.fontVariantCaps = type.caps;
    // Badge uppercases its label, which would leave small caps no lowercase letter to draw.
    style.textTransform = 'none';
  }
  return style;
}
