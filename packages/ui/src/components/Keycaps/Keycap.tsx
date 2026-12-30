import { useRef, type CSSProperties } from 'react';
import { Icon } from '../Icon/Icon';
import s from './Keycaps.module.css';
import { MODIFIER_LABELS } from '@weasel-js/gestures';
import { graphemeEnds } from '@weasel-js/text';
import { useLegendFit } from './useLegendFit';
import { LEGEND_NAMES } from './legendIcons';
import { getOwn } from '@weasel-js/registry';

const WIDE_GLYPHS = new Set(['⇥', '↵', '⏎', '␣']);
const FUNCTION_KEY = /^F([1-9]|1\d|2[0-4])$/;

/**
 * Width class of a keycap: a modifier glyph, a multi-character legend that
 * needs a wider chip, or a single character in a square one.
 */
export type KeycapKind = 'modifier' | 'wide' | 'square';

/**
 * Picks the chip width for a legend — modifier glyphs and anything longer
 * than one character, counted as the reader sees them, get the wider forms.
 * `modifier`, a `KeyLegend`'s, says whether it is a modifier's; left out, the
 * label decides, which knows only the built-in modifier legends.
 */
export function inferKeycapKind(label: string, modifier?: boolean): KeycapKind {
  if (modifier ?? (label === '⇪' || MODIFIER_LABELS.has(label))) return 'modifier';
  if (WIDE_GLYPHS.has(label)) return 'wide';
  if (graphemeEnds(label).length > 1) return 'wide';
  return 'square';
}

/** Visual style of a keycap chip. */
export type KeyCapVariant = 'default' | 'inverse';

/** Props for {@link KeyCap}. */
export interface KeyCapProps {
  /** Glyph rendered in the chip (modifier or key). */
  label: string;
  /** Whether the chip is a modifier's, as a `KeyLegend` says. Default: read
   *  from `label`. */
  modifier?: boolean;
  /** What a screen reader says for the key. Default: a built-in name for a
   *  symbol legend, "Shift" for ⇧; any other legend is read as written. */
  name?: string;
  /** Marks the chip as not required to trigger the action: its border
   *  goes dotted, to read as "may be held, but isn't required." In the
   *  `'inverse'` variant the face flips dark and the legend dims too. */
  inverted?: boolean;
  /** Visual style. `'default'` renders an unfilled chip whose border and
   *  legend are `currentColor`, so it takes the surrounding text color;
   *  `'inverse'` renders a filled chip. */
  variant?: KeyCapVariant;
  className?: string;
  /** Optional inline style. Useful for one-off width overrides (e.g.
   *  building a keyboard-layout where the space bar spans several
   *  standard-key widths); a `width` here overrides the wider kinds'
   *  minimum width and side padding, and a `fontSize` is the size a
   *  `KeyBank` shrinks the legend from. */
  style?: CSSProperties;
  /** Override the chip's font-family. Accepts any CSS font-family
   *  string. When omitted, the chip is set in a neutral sans stack rather
   *  than the UI font (`--wzl-font-ui`), so its legends read like real key
   *  legends; a rule on the chip's `className` does the same without an
   *  inline style. */
  font?: string;
  /** Inside a `KeyBank`, lets this key print a two-line spelling,
   *  overriding the bank's `wrap`. No effect outside a bank. */
  wrap?: boolean;
  /** The key's width is set by its layout rather than by its legend. Inside a
   *  `KeyBank` only a fixed key fits its legend to its box; any other prints
   *  its first spelling at the bank's scale. Defaults to true when `style`
   *  gives a `width` or the key is square, whose width the stylesheet fixes. */
  fixed?: boolean;
}

/** Single bordered keycap chip for one glyph (modifier or key). Use
 *  `KeySequence` to render a full shortcut. */
export function KeyCap({ label, modifier, name, inverted = false, variant = 'default', className, style, font, wrap, fixed }: KeyCapProps) {
  const ref = useRef<HTMLElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const kind = inferKeycapKind(label, modifier);
  const sized = style?.width !== undefined;
  const look = JSON.stringify([kind, font, className, style, inverted, variant]);
  const fit = useLegendFit(ref, probe, label, { wrap, look, fixed: fixed ?? (sized || kind === 'square') });
  const resolvedStyle = {
    ...style,
    ...(font && { fontFamily: font }),
  } as CSSProperties;
  const keyName = name ?? getOwn(LEGEND_NAMES, label) ?? getOwn(LEGEND_NAMES, fit.label)
    ?? (fit.label !== label ? label : undefined);
  const spoken = inverted ? `${keyName ?? label}, optional` : keyName;
  const textName = spoken !== fit.label ? spoken : undefined;
  const legendStyle = fit.scale === undefined ? undefined : { '--key-legend-scale': String(fit.scale) } as CSSProperties;
  const legendClass = fit.wrapped ? `${s.legend} ${s.wrappedLegend}` : s.legend;
  return (
    <kbd
      ref={ref}
      className={[s.key, className].filter(Boolean).join(' ')}
      data-kind={kind}
      data-sized={sized || undefined}
      data-fn={FUNCTION_KEY.test(label) || undefined}
      data-banked={fit.banked || undefined}
      data-variant={variant === 'default' ? undefined : variant}
      data-inverted={inverted || undefined}
      data-wrapped={fit.wrapped || undefined}
      data-line-height={style?.lineHeight != null || undefined}
      style={resolvedStyle}
    >
      {fit.icon ? (
        <span className={legendClass} style={legendStyle}>
          <Icon name={fit.icon} className={s.legendIcon} aria-label={spoken} />
          <span className={s.legendText} aria-hidden={spoken ? true : undefined}>{fit.label}</span>
        </span>
      ) : (
        <span className={legendClass} style={legendStyle} role={textName ? 'img' : undefined} aria-label={textName}>
          {fit.label}
        </span>
      )}
      {fit.measured && (
        <span ref={probe} className={s.typeProbe} aria-hidden>
          {fit.forms.map((form, i) => (
            <span key={i} className={form.includes('\n') ? `${s.typeForm} ${s.wrappedLegend}` : s.typeForm} data-legend={form} />
          ))}
        </span>
      )}
    </kbd>
  );
}
