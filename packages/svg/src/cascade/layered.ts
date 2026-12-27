/** One element's declarations laid over each other, layer by layer, and what `revert` and `revert-layer` roll them back to. */
import type { Declaration } from '../stylesheets/cssScan';
import { READ_PAST_CASCADE } from '../properties/geometryProperties';
import { originAttributeAsCss } from '../cssAnimation/cssPlacementSyntax';
import { longhandsOf } from './shorthands';

/** Each declared property's value, null where every declaration of it was rolled back. */
type Values = Map<string, string | null>;

/** What of a stylesheet rule the layers read: its declarations, and its layer's rank for normal ones. */
export interface LayeredRule { readonly rank: number; readonly declarations: readonly Declaration[] }

/** What `value` of `prop` comes to in a layer over `below`. */
function rolledBack(prop: string, value: string, below: ReadonlyMap<string, string | null>): string | null {
  const word = value.trim().toLowerCase();
  if (word === 'revert-layer') return below.get(prop) ?? null;
  // Every declaration here is the author's, and no user-agent rule sets an SVG property. An attribute read outside the
  // cascade is the author's too, so a `revert` of it leaves the word that overrides it.
  if (word === 'revert') return READ_PAST_CASCADE.has(prop) ? 'unset' : null;
  return value;
}

/**
 * The declarations of one element: its presentation attributes, then its rules by layer, then its `style` attribute, a
 * layer of its own over them all, and the `!important` ones over every normal one. `revert-layer` gives, at either
 * importance, the value the layers below its own give, as if its own declared neither. So an `!important` one in a rule
 * rolls back to what stood before that layer's normal declarations, and one in the `style` attribute to every rule's.
 */
export class LayeredValues {
  private readonly normal: Values = new Map();
  private readonly important: Values = new Map();

  constructor(private readonly onWarn?: (message: string) => void) {}

  attribute(name: string, value: string): void {
    this.take(this.normal, new Map(), name, name === 'transform-origin' ? originAttributeAsCss(value) : value, `${name}="${value}"`);
  }

  /** Apply `rules`, in the cascade's order for normal declarations, and `byImportance`, the same in its order for `!important` ones, then `inline`. */
  declare(rules: readonly LayeredRule[], byImportance: readonly LayeredRule[], inline: readonly Declaration[]): void {
    const below = new Map<number, ReadonlyMap<string, string | null>>();
    for (const { rank, declarations } of rules) {
      if (!below.has(rank)) below.set(rank, new Map(this.normal));
      this.apply(declarations, false, below.get(rank)!);
    }
    const belowInline = new Map(this.normal);
    this.apply(inline, false, belowInline);
    for (const { rank, declarations } of byImportance) this.apply(declarations, true, below.get(rank)!);
    this.apply(inline, true, new Map([...belowInline, ...this.important]));
  }

  /** Every property's value, but those rolled back to nothing. */
  values(): Map<string, string> {
    const out = new Map<string, string>();
    for (const [prop, value] of new Map([...this.normal, ...this.important])) if (value !== null) out.set(prop, value);
    return out;
  }

  /** The properties an `!important` declaration sets. */
  importantProperties(): ReadonlySet<string> {
    return new Set(this.important.keys());
  }

  private apply(declarations: readonly Declaration[], important: boolean, below: ReadonlyMap<string, string | null>): void {
    const into = important ? this.important : this.normal;
    for (const d of declarations) if (d.important === important) this.take(into, below, d.prop, d.value, `${d.prop}: ${d.value}`);
  }

  private take(into: Values, below: ReadonlyMap<string, string | null>, prop: string, value: string, written: string): void {
    const longhands = longhandsOf(prop, value);
    if (longhands === null) this.onWarn?.(`${written} is not a valid ${prop}; it is ignored, as CSS ignores it`);
    else for (const [longhand, part] of longhands) into.set(longhand, rolledBack(longhand, part, below));
  }
}
