/**
 * What a SMIL animation lets go to where others of its attribute lie beneath it: SMIL's sandwich shows the
 * topmost of them still in effect, which a frozen one stays, and the attribute's own value only where none is.
 */
import type { ClipKey, ClipSampledTrack, ClipTrack } from '@weasel-js/animator';
import type { Interval } from './smilTime';
import { addValues, type SmilValue } from './smilValues';
import { mixed } from './weighed';

/** One interval of an animation as it lies on its attribute: when it plays, how it composites, the key it lets go
 *  by where it lets go, and the value it holds where it freezes. */
export interface Layer {
  /** Its target and attribute, one key for every animation of the pair. */
  moves: string;
  at: Interval;
  composite?: ClipSampledTrack['composite'];
  letGo?: ClipKey;
  frozen?: SmilValue;
  /** How much of what it froze on shows, the rest what is beneath it. Default all of it. */
  share?: number;
}

/** The last key of `tracks`' last sampled track: where an animation lets go, or holds what it froze on. */
export function lastKeyOf(tracks: readonly ClipTrack[]): ClipKey | undefined {
  const last = tracks.at(-1);
  return last?.kind === 'sampled' ? last.keys.at(-1) : undefined;
}

/**
 * Each replacing layer of `layers`, lowest priority first, that lets go: its let-go key set to what the layers beneath
 * it show there, where they show a constant. That is the topmost replacing layer frozen there, or the attribute's own
 * value with none, plus what every additive layer above that one adds where it is frozen too. One beneath still
 * playing leaves the key as it is: the attribute's own value, which a replacing one covers.
 */
export function revealBeneath(layers: readonly Layer[]): void {
  layers.forEach((layer, i) => {
    const key = layer.letGo;
    if (key && layer.composite === 'replace') key.value = beneath(layers.slice(0, i), layer.moves, key.t, key.value as SmilValue);
  });
}

/** What `layers` of `moves` show at `t`, `own` the attribute's value: see {@link revealBeneath}. */
function beneath(layers: readonly Layer[], moves: string, t: number, own: SmilValue): SmilValue {
  let added: SmilValue | null = null;
  const plus = (v: SmilValue): SmilValue => (added === null ? v : addValues(v, added) ?? v);
  for (let j = layers.length - 1; j >= 0; j -= 1) {
    const under = layers[j];
    if (under.moves !== moves || under.at.begin > t || under.composite === undefined) continue;
    if (under.at.end > t) return own;
    if (under.frozen === undefined) continue;
    if (under.composite === 'replace') return plus(mixed(under.share === undefined ? under.frozen : beneath(layers.slice(0, j), moves, t, own), under.frozen, under.share ?? 1));
    added = added === null ? under.frozen : addValues(added, under.frozen);
    if (added === null) return own;
  }
  return plus(own);
}
