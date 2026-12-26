import { getOwn } from '@weasel-js/registry';
import type { AxisChoice, RawToken, ThemeDefinition, Varying } from '@weasel-js/theme';
import { contrast, finalSolidHex, solidHex, type DeriveResult, type SemanticRule } from '@weasel-js/theme/engine';
import type { ModeView } from './draft';
import { leafAt, ownPinAt, pinApplies, ruleProblemOf, ruleSummary, stepOf } from './model';
import { stepsWhere } from './ramps';

export type RuleKind = 'step' | 'offset' | 'contrast' | 'ref' | 'literal';

export const RULE_KINDS: readonly { readonly value: RuleKind; readonly label: string }[] = [
  { value: 'step', label: 'Step' },
  { value: 'offset', label: 'Offset' },
  { value: 'contrast', label: 'Contrast' },
  { value: 'ref', label: 'Reference' },
  { value: 'literal', label: 'Literal' },
];

export function ruleKind(rule: SemanticRule): RuleKind {
  if ('ref' in rule) return 'ref';
  if ('contrast' in rule) return 'contrast';
  if ('offset' in rule) return 'offset';
  if ('step' in rule) return 'step';
  return 'literal';
}

type Ramps = Readonly<Record<string, readonly string[]>>;

/** Each ramp's steps wherever `where` holds (axis to value), so a rule there can name any of them ({@link stepsWhere}). */
export function rampStepsWhere(chain: ThemeDefinition, where: Readonly<Record<string, string>>): Ramps {
  return Object.fromEntries(Object.entries(chain.ramps ?? {}).map(([name, entry]) => [name, stepsWhere(entry, chain, where)]));
}

/** What the rule of `name` produced in `result`, beneath any pin over it; undefined when it produced nothing. */
export function ruleOutput(result: DeriveResult, name: string): RawToken | undefined {
  const p = getOwn(result.provenance, name);
  if (p?.layer !== 'semantics') return undefined;
  return p.pinned ? p.generated : getOwn(result.tokens, name);
}

/** The resolved color of `name` in `v`, only where this draft derived a token for it: the baked theme leaves out a token
 *  that failed, and the resolved one then falls through to what the parent theme gives, which derive never measures. */
function derivedColor(v: ModeView, name: string): string | undefined {
  return getOwn(v.result.tokens, name) === undefined ? undefined : (v.resolved as Readonly<Record<string, string>>)[`--wzl-${name}`];
}

export interface ContrastCheck {
  readonly against: string;
  readonly min: number;
  /** null when either side is not a solid hex color. */
  readonly ratio: number | null;
}

export interface SemanticCell {
  readonly mode: string | undefined;
  readonly hex: string;
  readonly step: string | undefined;
  /** What the rule alone produced; undefined under a pin with no rule beneath it. */
  readonly produced: string | undefined;
  readonly pin: string | undefined;
  readonly checks: readonly ContrastCheck[];
}

export interface SemanticRowView {
  readonly name: string;
  readonly summary: string;
  readonly pinned: boolean;
  /** A pin of this definition's own applies at a shown selection, which it can revert there; an inherited pin it cannot. */
  readonly ownPin: boolean;
  readonly cells: readonly SemanticCell[];
  /**
   * The measured check closest to failing (smallest `ratio - min`; null when none was measured), passing only when every
   * check was measured and cleared its minimum. Null when the rule asks for no contrast.
   */
  readonly worst: { readonly ratio: number | null; readonly min: number | null; readonly pass: boolean; readonly unmeasured: number } | null;
}

const text = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v));

/** A contrast `rule` asks for: one a contrast rule selects its step by, or one its `check` audits on the final value. */
interface Wanted {
  readonly against: string;
  readonly min: number;
  readonly by: 'rule' | 'check';
}

/** The contrast checks `rule` asks for at `selection`: a contrast rule's surfaces and its `check`'s. */
function wantedAt(rule: Varying<SemanticRule>, selection: AxisChoice): Wanted[] {
  const picked = leafAt(rule, selection);
  // derive reports a malformed rule, or a malformed check, and measures nothing for it.
  if (ruleProblemOf(picked) !== undefined) return [];
  return [
    ...(picked && 'contrast' in picked ? picked.contrast.against.map((against) => ({ against, min: picked.contrast.min, by: 'rule' as const })) : []),
    ...(picked?.check ? picked.check.against.map((against) => ({ against, min: picked.check!.contrast, by: 'check' as const })) : []),
  ];
}

export function semanticRows(draft: ThemeDefinition, merged: ThemeDefinition, views: readonly ModeView[]): SemanticRowView[] {
  return Object.entries(merged.semantics ?? {}).map(([name, rule]) => {
    // A mode whose rule produced no token still asked for its checks: each counts, unmeasured.
    const unproduced = views
      .filter((v) => !getOwn(v.result.tokens, name))
      .flatMap((v): ContrastCheck[] => wantedAt(rule, v.selection).map(({ against, min }) => ({ against, min, ratio: null })));
    const cells = views
      .flatMap((v): SemanticCell[] => {
        const token = getOwn(v.result.tokens, name);
        if (!token) return [];
        const final = v.resolved as Readonly<Record<string, string>>;
        const p = getOwn(v.result.provenance, name)!;
        // A pin over no rule value is layer `pins` with `pinned` false; it is still the pin.
        const pinned = pinApplies(v.result, name);
        const hex = final[`--wzl-${name}`] ?? text(token.value);
        const solid = solidHex(hex);
        // A contrast rule is measured by what it produced, as derive selected its step: the generated token beneath a pin,
        // and nothing where only the pin stands. The surfaces are final colors either way, as derive reads them.
        const output = ruleOutput(v.result, name);
        const produced =
          output === undefined ? undefined
          : output === token ? finalSolidHex(v.result.tokens, name)
          : finalSolidHex({ ...v.result.tokens, ...Object.fromEntries([[name, output]]) }, name);
        const checks = wantedAt(rule, v.selection).map(({ against, min, by }): ContrastCheck => {
          if (by === 'rule') {
            const surface = finalSolidHex(v.result.tokens, against);
            return { against, min, ratio: produced !== undefined && surface !== undefined ? contrast(produced, surface) : null };
          }
          const other = derivedColor(v, against);
          const otherSolid = other === undefined ? undefined : solidHex(other);
          return { against, min, ratio: solid !== undefined && otherSolid !== undefined ? contrast(solid, otherSolid) : null };
        });
        return [{
          mode: v.mode,
          hex,
          step: stepOf(name, v.result),
          produced: pinned ? (p.generated === undefined ? undefined : text(p.generated.value)) : text(token.value),
          pin: pinned ? text(token.value) : undefined,
          checks,
        }];
      });
    const all = [...cells.flatMap((c) => c.checks), ...unproduced];
    const measured = all.filter((c): c is ContrastCheck & { ratio: number } => c.ratio !== null);
    const unmeasured = all.length - measured.length;
    const closest = measured.reduce<(typeof measured)[number] | null>((w, c) => (w === null || c.ratio - c.min < w.ratio - w.min ? c : w), null);
    const worst =
      all.length === 0
        ? null
        : {
            ratio: closest?.ratio ?? null,
            min: closest?.min ?? null,
            pass: unmeasured === 0 && measured.every((c) => c.ratio >= c.min),
            unmeasured,
          };
    return {
      name,
      summary: ruleSummary(rule),
      pinned: cells.some((c) => c.pin !== undefined),
      ownPin: views.some((v) => ownPinAt(draft, v.result, name, v.selection)),
      cells,
      worst,
    };
  });
}
