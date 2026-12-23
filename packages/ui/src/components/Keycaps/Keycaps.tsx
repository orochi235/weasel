import { Fragment } from 'react';
import s from './Keycaps.module.css';
import { SHORTCUT_LEADER_SEPARATOR, type KeyLegend } from '@weasel-js/gestures';
import { KeyCap, inferKeycapKind, type KeyCapVariant } from './Keycap';

export type { KeyLegend };

/** Where {@link KeySequence} draws its separator. */
export type KeySequenceJoins = 'all' | 'key' | 'none';

/** Props for {@link KeySequence}. */
export interface KeySequenceProps {
  /** Keys to render. `undefined` or empty renders a muted em-dash, after the `leader` if there is one.
   *  Modifiers are always rendered first regardless of input order; relative
   *  order within each group is preserved. */
  keys: readonly KeyLegend[] | undefined;
  /** Glyph drawn wherever {@link joins} places a separator. Defaults to `'+'`. */
  separator?: string;
  /** Where the separator goes. Defaults to `'key'`.
   *  - `'all'`: between every pair of chips — `⌘ + ⇧ + K`, `⌘ + ⇧`, `A + B`.
   *  - `'key'`: before every non-modifier — `⌘ ⇧ + K`, `⌘ + K + L`, `A + B`.
   *    Modifiers stay unjoined, so `⌘ ⇧` gets none.
   *  - `'none'`: never. */
  joins?: KeySequenceJoins;
  /** Forwarded to every `KeyCap` in the sequence. `'default'` renders
   *  unfilled chips whose border + legend are `currentColor`; `'inverse'`
   *  renders filled ones. */
  variant?: KeyCapVariant;
  /** Forwarded to every `KeyCap` in the sequence. Overrides the design-
   *  system UI font for that chip only. */
  font?: string;
  /** The keymaps leading to the keys, outermost first, each drawn by its label
   *  before them: `Loupe ▸ 2`. `formatShortcutParts` gives these. */
  leader?: readonly { label: string }[];
  /** Sits in a line of prose: the row rests on the text's baseline, and its
   *  keys are shorter so they do not push the line apart. */
  inline?: boolean;
  className?: string;
}

/** Renders a shortcut as a row of `KeyCap` chips, one per key. Optional
 *  keys render inverted to distinguish them from required ones. */
export function KeySequence({ keys, separator = '+', joins = 'key', variant = 'default', font, leader, inline = false, className }: KeySequenceProps) {
  const empty = !keys || keys.length === 0;
  if (empty && !leader?.length) {
    return <span className={[s.keysEmpty, className].filter(Boolean).join(' ')}>—</span>;
  }
  const isModifier = (k: KeyLegend) => inferKeycapKind(k.label, k.modifier) === 'modifier';
  const ordered = (keys ?? [])
    .map((k, i) => ({ k, i }))
    .sort((a, b) => Number(!isModifier(a.k)) - Number(!isModifier(b.k)) || a.i - b.i)
    .map(({ k }) => k);
  const sepBefore = (i: number): boolean =>
    i > 0 &&
    (joins === 'all' || (joins === 'key' && !isModifier(ordered[i]!)));
  return (
    <span className={[s.keys, className].filter(Boolean).join(' ')} data-inline={inline || undefined}>
      {leader?.map((step, i) => (
        <span key={`leader-${i}`} className={s.unbroken}>
          <span className={s.leader}>{step.label}</span>
          <span className={s.leaderSep} aria-hidden="true">{SHORTCUT_LEADER_SEPARATOR.trim()}</span>
        </span>
      ))}
      {empty ? <span className={[s.sep, s.keysEmpty].join(' ')}>—</span> : null}
      {ordered.map((k, i) => {
        const chip = <KeyCap label={k.label} modifier={k.modifier} name={k.name} inverted={k.optional ?? false} variant={variant} font={font} />;
        return sepBefore(i)
          ? <span key={i} className={s.unbroken}><span className={s.sep}>{separator}</span>{chip}</span>
          : <Fragment key={i}>{chip}</Fragment>;
      })}
    </span>
  );
}
