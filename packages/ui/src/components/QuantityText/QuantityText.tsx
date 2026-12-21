import { present, presentRange, presentVector, unitSymbol, type Display, type Presentation, type Quantity } from '@weasel-js/quantity';
import s from './QuantityText.module.css';
import { useFieldLocale } from '../../useFieldLocale';

/** Props for {@link QuantityText}: one of `value`, `range`, `vector`, and `unit`. */
export type QuantityTextProps = {
  /** The display for a value that carries none of its own. */
  display?: Display;
  /** BCP 47 locale. Default the number fields' locale: the nearest `I18nProvider`'s, else the browser's. */
  locale?: string;
  /** Draw no extra spoken copy where the spoken form differs from the text: set where the control around this speaks
   *  the value itself. The visible text stays exposed to assistive technology; to silence the readout entirely, wrap
   *  it in an `aria-hidden` element. */
  mute?: boolean;
  /** Hang a sign that attaches to the number (`%`, `°`, `″`) and ends the box past its end, out of flow, so the box
   *  ends at the number and nothing laid out around it moves for the sign. A range's or a vector's earlier signs stay
   *  beside their numbers. */
  hang?: boolean;
  className?: string;
} & (
    | { value: Quantity; range?: undefined; vector?: undefined; unit?: undefined }
    | {
        /** A unit with no number: what a field holding the number shows after it, written as the unit
         *  catalog writes it. A form that attaches to the number is marked `data-attach`, and one the catalog
         *  raises, `%`, `data-raise` as well. */
        unit: string;
        /** The unit's compact form, where it has one. */
        compact?: boolean;
        value?: undefined;
        range?: undefined;
        vector?: undefined;
      }
    | {
        /** Both ends. A unit or percent sign they share is written once, after the second. */
        range: readonly [from: Quantity, to: Quantity];
        value?: undefined;
        vector?: undefined;
        unit?: undefined;
        /** What goes between the ends. Default an en dash. */
        separator?: string;
        /** The separator read aloud. Default ` to `. */
        spokenSeparator?: string;
      }
    | {
        vector: readonly Quantity[];
        value?: undefined;
        range?: undefined;
        unit?: undefined;
        /** A name before each member, by position: `['x', 'y']`. */
        labels?: readonly string[];
        /** What goes between members. Default `, `. */
        separator?: string;
      }
  );

function presented(props: Exclude<QuantityTextProps, { unit: string }>, locale: string): Presentation {
  const { display } = props;
  if (props.range !== undefined) {
    return presentRange(props.range[0], props.range[1], display, { locale, separator: props.separator, spokenSeparator: props.spokenSeparator });
  }
  if (props.vector !== undefined) return presentVector(props.vector, display, { locale, separator: props.separator, labels: props.labels });
  return present(props.value, display, { locale });
}

/** The unit that ends a value's or a composite's HTML, the one a hung box would hang. */
const TRAILING_UNIT = /<span data-part="unit">([^<]*)<\/span><\/data>(?:<\/span>)?$/;

/** One value's HTML with its MathML drawn in place of its parts, inside the same `<data>` and so with its tone, and
 *  the parts kept beside it, hidden, so a copy reads the text form. */
function stackedHtml(html: string, mathml: string): string {
  const open = html.indexOf('>') + 1;
  const close = html.lastIndexOf('</data>');
  return `${html.slice(0, open)}<span class="${s.math}">${mathml}</span><span class="${s.hidden}" aria-hidden="true">${html.slice(open, close)}</span></data>`;
}

/** A vector's HTML with each stacked member drawn as {@link stackedHtml} draws one value. The vector's HTML holds each
 *  member's own, in order. */
function withStackedMembers(html: string, members: readonly Presentation[]): string {
  let out = '';
  let at = 0;
  for (const m of members) {
    if (!m.stacked || m.mathml === undefined) continue;
    const i = html.indexOf(m.html, at);
    if (i < 0) continue;
    out += html.slice(at, i) + stackedHtml(m.html, m.mathml);
    at = i + m.html.length;
  }
  return at === 0 ? html : out + html.slice(at);
}

/**
 * A quantity, a range of two, or a vector of several, drawn as the HTML form
 * `@weasel-js/quantity` writes: a `<data value>` for each value, a
 * `data-part` span for each named run in it, and a `data-composite` span
 * around a range or a vector. A unit alone is the `unit` part with no
 * `<data>` around it. A stylesheet reaches a unit, a label, or a
 * separator by those attributes. A value or a vector's member whose display is
 * `stacked`, a fraction's, is drawn as its MathML form inside its `<data value>`,
 * with its text form hidden beside it so a copy reads `1/2`. A range keeps the
 * text form, since its ends share one unit written after the second. Where the
 * spoken form differs from the text, a screen reader gets the spoken form,
 * unless `mute` is set; `mute` never hides the visible text.
 */
export function QuantityText(props: QuantityTextProps) {
  const locale = useFieldLocale(props.locale);
  if (props.unit !== undefined) {
    const shown = unitSymbol(props.unit, { compact: props.compact });
    return <span className={[s.quantity, s.figures, props.className].filter(Boolean).join(' ')}><span data-part="unit" data-attach={shown.attaches ? '' : undefined} data-raise={shown.attaches && shown.raised ? '' : undefined}>{shown.text}</span></span>;
  }
  const { text, spoken, html, mathml, stacked } = presented(props, locale);
  const reads = !props.mute && spoken !== text;
  const drawn = props.vector !== undefined
    ? withStackedMembers(html, props.vector.map((q) => present(q, props.display, { locale })))
    : stacked && mathml !== undefined && props.value !== undefined ? stackedHtml(html, mathml) : html;
  const drawsMath = drawn !== html;
  // Only the box's last sign hangs. Whether a unit attaches is the catalog's to say, by the form the display wrote.
  const unitText = props.hang ? TRAILING_UNIT.exec(html)?.[1] : undefined;
  return (
    <span
      className={[s.quantity, !drawsMath && s.figures, props.className].filter(Boolean).join(' ')}
      data-hang={props.hang ? (unitText !== undefined && unitSymbol(unitText).attaches ? 'unit' : '') : undefined}
    >
      {/* The package escapes every run it writes, a consumer's labels and separators included. */}
      <span aria-hidden={reads || undefined} dangerouslySetInnerHTML={{ __html: drawn }} />
      {reads && <span className={s.hidden}>{spoken}</span>}
    </span>
  );
}
