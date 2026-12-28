/**
 * A CSS animation whose keyframes give no value at 0% or 100%, over another animation of its property: it starts or ends
 * at what that one shows, so it is laid over it by a weight, 0 at the end it gives no value for and 1 at its own.
 */
import type { Stop } from './cssKeys';
import type { Layer, Moved } from './cssStack';
import type { CssAnimation } from './cssTiming';
import { sameShape, type SmilKind, type SmilValue } from '../smil/smilValues';
import { mixed, overshoots } from '../smil/weighed';

type Warn = (message: string) => void;

/** An animation's values with each end it gives none for standing at the keyframe beside it, and the weight of each. */
export interface Mix {
  values: SmilValue[]; stops: Stop[]; weights: number[];
  /** For a transform, the type its values are of. */
  type?: string;
  /** Whether its values are colors, which blend channel by channel only where their alphas are the same. */
  colors?: boolean;
}

/** `list`, one item a stop, with each at a stop marked `under` replaced by the one beside it. */
export const besideUnder = <T>(list: readonly T[], stops: readonly Stop[]): T[] =>
  list.map((v, i) => (stops[i].under ? list[i === 0 ? 1 : i - 1] : v));

export const weightsOf = (stops: readonly Stop[]): number[] => stops.map((s) => (s.under ? 0 : 1));

/** The {@link Mix} of a property other than `transform`; null where its values do not blend by number, and undefined
 *  where its keyframes give both ends. */
export function mixOf(kind: SmilKind, values: readonly SmilValue[], stops: readonly Stop[]): Mix | null | undefined {
  if (!stops.some((s) => s.under)) return undefined;
  const own = besideUnder(values, stops);
  if (kind === 'path' || kind === 'display' || kind === 'string' || !own.every((v) => !Array.isArray(v) || v.length > 0)) return null;
  if (kind !== 'dashes' && !sameShape(own)) return null;
  return { values: own, stops: [...stops], weights: weightsOf(stops), ...(kind === 'color' ? { colors: true } : {}) };
}

/** Whether a transform `type`'s numbers blend by themselves: one list of functions, none of them a matrix, whose angle
 *  would go the way its numbers do rather than the short way. */
const blendsByNumber = (type: string): boolean => !/[|mM]/.test(type.slice(type.indexOf(':') + 1));

/** Whether what `mix` gives blends, number by number, with whatever each of `beneath` shows. */
function blends(mix: Mix, beneath: readonly Moved[]): boolean {
  if (mix.type !== undefined) {
    return blendsByNumber(mix.type) && beneath.every((m) => m.type === mix.type && (!m.mix || m.mix.type === mix.type));
  }
  const values = beneath.flatMap((m) => m.values);
  if (mix.colors) {
    const alphas = new Set([...mix.values, ...values].map((v) => (v as number[])[3]));
    return alphas.size === 1 && !alphas.has(undefined as never);
  }
  if (beneath.some((m) => m.dashes)) return values.every((v) => (v as number[]).length > 0);
  return sameShape([...mix.values, ...values]);
}

/** Whether an easing into or out of an end `mix` gives no value for goes past it or past the keyframe beside it. */
const pastItsEnds = ({ stops }: Mix, a: CssAnimation): boolean =>
  stops.slice(1).some((to, i) => {
    const { under, easing } = stops[i];
    return to.under !== under && overshoots(easing === null ? a.easing : easing);
  });

/**
 * `layers`, bottom first, each left with a {@link Mix} only where it can take up what `beneathOf` says shows under it:
 * with nothing there, it starts and ends at the element's own value, as it does, with a warning, where the two do not blend.
 */
export function mixable(id: string, layers: readonly Layer[], beneathOf: (upTo: readonly Layer[]) => readonly Layer[], warn: Warn): Layer[] {
  const out: Layer[] = [];
  for (const layer of layers) {
    const { a, moved } = layer;
    const beneath = moved.mix === undefined ? [] : beneathOf([...out, { ...layer, moved: { ...moved, mix: moved.mix ?? NOTHING } }]);
    const takes = beneath.length > 0 && !!moved.mix && blends(moved.mix, beneath.map((l) => l.moved));
    const what = `#${id}'s "${a.name}" starts or ends at the ${moved.target.slice(id.length + 1).replace(/^transform\..*/, 'transform')} "${beneath.at(-1)?.a.name}" shows`;
    if (beneath.length > 0 && !takes) warn(`${what}, which the import cannot blend it with; it takes the element's own`);
    if (takes && pastItsEnds(moved.mix!, a)) warn(`${what} by an easing that overshoots, which the import holds at either end`);
    out.push(takes || moved.mix === undefined ? layer : { ...layer, moved: { ...moved, mix: undefined } });
  }
  return out;
}

const NOTHING: Mix = { values: [], stops: [], weights: [] };

/** `layer` with the values its {@link Mix} gives, and with the weights in their place: laid out alike, as each other's tracks. */
export function mixLayers(layer: Layer): { values: Layer; weights: Layer } {
  const { mix, ...moved } = layer.moved;
  const { values, stops, weights } = mix!;
  return {
    values: { ...layer, moved: { ...moved, values, stops, lerps: true } },
    weights: { ...layer, moved: { target: moved.target, values: weights, stops, rest: null, lerps: true } },
  };
}

/** What a mixing animation leaves over `under` once it is done, from the last keys of its values and its weights. */
export const leftBy = (under: SmilValue, value: SmilValue, weight: SmilValue): SmilValue => mixed(under, value, weight as number);
