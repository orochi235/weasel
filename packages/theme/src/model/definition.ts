import type { AxisDefs, Varying } from './axes.ts';
import type { SerializableColorList } from '../values/colorListItems.ts';
import type { TokenValue } from './dtcg/types.ts';

/** A number, or `{seeds.name}`. */
export type NumberParam = Varying<number | string>;

/** A pin with its metadata. `type` defaults to that of the token it replaces. */
export interface PinObject {
  readonly value: TokenValue;
  readonly type?: string;
  readonly description?: string;
  /** Render the referenced color at this alpha, 0–1. */
  readonly alpha?: number;
  /** Axes the token's pref is scoped by even where its values do not differ along them. */
  readonly scope?: readonly string[];
}

/** A bare value or `{ value, type?, description?, alpha? }`. The value may be a `{token}` reference. */
export type PinValue = TokenValue | PinObject;

/** A ramp that walks lightness between two ends at one hue, or between anchor colors. */
export interface LightnessRampDef {
  readonly kind: 'lightness';
  readonly steps: Varying<readonly string[]>;
  /** First and last step's OKLCH lightness. */
  readonly lightness: Varying<readonly [NumberParam, NumberParam]>;
  /** 0 to 1: 0 walks evenly; 1 follows a smoothstep S. */
  readonly curve?: NumberParam;
  /** Degrees. Ignored when an anchor is given. */
  readonly hue?: NumberParam;
  readonly chroma?: Varying<{ readonly peak: NumberParam; readonly lightBias?: NumberParam; readonly darkBias?: NumberParam }>;
  /**
   * Step name → exact hex (or `{seeds.name}`). An anchor's hue and chroma replace `hue` and `chroma.peak`; with several,
   * both blend by step between consecutive anchors, and steps outside them take the nearest anchor's.
   */
  readonly anchor?: Varying<Readonly<Record<string, Varying<string>>>>;
  readonly description?: string;
  readonly describe?: Readonly<Record<string, string>>;
}

/** A ramp of distinct hues from the palette generator, one per step. */
export interface CategoricalRampDef {
  readonly kind: 'categorical';
  readonly steps: Varying<readonly string[]>;
  /** Any of the palette generator's `Constraints` except `count` and `anchors`. */
  readonly gates?: Varying<Readonly<Record<string, Varying<number | string>>>>;
  /** Colors held in the ramp, each filling the step its `name` names. */
  readonly anchors?: readonly { readonly name: string; readonly hue: number; readonly lightness: number; readonly chroma?: number }[];
  readonly description?: string;
  readonly describe?: Readonly<Record<string, string>>;
}

/** A named color ramp: each step becomes a token `<ramp>-<step>`. */
export type RampDef = LightnessRampDef | CategoricalRampDef;

/** What every scale has beside the rule its steps follow. */
export interface ScaleCommon {
  readonly steps: Varying<readonly string[]>;
  readonly base: NumberParam;
  readonly description?: string;
  readonly describe?: Readonly<Record<string, string>>;
}

/** Linear: `base + step × i`. */
export type LinearScaleDef = ScaleCommon & { readonly step: NumberParam; readonly ratio?: never; readonly factors?: never };
/** Geometric: `base × ratio^i`. */
export type GeometricScaleDef = ScaleCommon & { readonly ratio: NumberParam; readonly step?: never; readonly factors?: never };
/** Explicit: `base × factors[i]`, one per step. For a ramp no single rule fits. */
export type ExplicitScaleDef = ScaleCommon & { readonly factors: Varying<readonly NumberParam[]>; readonly step?: never; readonly ratio?: never };

/**
 * A named dimension scale in whole px: each step becomes a token `<scale>-<step>`, by exactly one of `step`,
 * `ratio`, and `factors`.
 */
export type ScaleDef = LinearScaleDef | GeometricScaleDef | ExplicitScaleDef;

/** What every semantic rule may carry beside the way it derives its value. */
export interface SemanticCommon {
  readonly type?: string;
  readonly description?: string;
  /** Audited, never applied. */
  readonly check?: { readonly contrast: number; readonly against: readonly string[] };
}

/** What a rule that lands on a ramp step may carry: a ramp step is a color, so its `type`, if written, is `color`. */
export type RampRuleCommon = Omit<SemanticCommon, 'type'> & { readonly type?: 'color' };

/** A named step of a ramp. */
export type StepRule = RampRuleCommon & { readonly ramp: string; readonly step: Varying<string> };
/**
 * `offset` steps from wherever `from` lands on its ramp. `away` moves toward the ramp's farther end; `lighter` and
 * `darker` read which end is which from the ramp's colors.
 */
export type OffsetRule = RampRuleCommon & { readonly from: string; readonly offset: number; readonly dir: 'lighter' | 'darker' | 'away' };
/**
 * A step of `ramp` that clears WCAG `contrast.min` against every token in `against`: the first that does walking away
 * from the surfaces toward the ramp end farther from them in lightness, then walking away from them toward the other
 * end, then the best-contrasting step between the surfaces. When no step clears, the best one is used and a
 * `contrast-unmet` issue reported.
 */
export type ContrastRule = RampRuleCommon & { readonly ramp: string; readonly contrast: { readonly min: number; readonly against: readonly string[] } };
/** An alias of another token, optionally at an alpha. */
export type RefRule = SemanticCommon & { readonly ref: string; readonly alpha?: number };
/** A fixed value. */
export type LiteralRule = SemanticCommon & { readonly value: TokenValue };
/** How a semantic token derives its value. */
export type SemanticRule = StepRule | OffsetRule | ContrastRule | RefRule | LiteralRule;

/**
 * A layered theme as authored. Seeds feed the layers after them; ramps, scales, semantics and components each
 * produce their own tokens, and naming one token twice among them is an issue. A pin replaces the token of its name,
 * or adds one.
 */
export interface ThemeDefinition {
  readonly name: string;
  /** Another definition's name. Absent or null: extends nothing. */
  readonly extends?: string | null;
  readonly description?: string;
  readonly axes?: AxisDefs;
  readonly seeds?: Readonly<Record<string, Varying<number | string>>>;
  readonly ramps?: Readonly<Record<string, RampDef>>;
  readonly scales?: Readonly<Record<string, ScaleDef>>;
  readonly semantics?: Readonly<Record<string, Varying<SemanticRule>>>;
  readonly components?: Readonly<Record<string, Varying<PinValue>>>;
  readonly pins?: Readonly<Record<string, Varying<PinValue>>>;
  /** The colors a `tint` index picks from. Absent: the nearest theme it extends that has one, else the swatch ramp. */
  readonly tints?: SerializableColorList;
}
