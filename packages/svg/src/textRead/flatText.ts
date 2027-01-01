/** An element a `<text>` holds that is no `<tspan>`, a link for one, read as its text alone. */
import { deriveStyle, visibilityHides, type StyleContext } from '../cascade/cascade';
import { leftOutOfText } from '../read/hiddenElement';
import { nested } from '../read/nestingLimit';
import { isCharacterData, type KeptText } from './textWhitespace';

/** A stretch with the same visibility and whitespace behavior. */
export interface FlatPart { text: string; readonly hidden: boolean; readonly preserve: boolean }

/** `flat`'s text, cut where the elements holding it turn `visibility` off or on. `around` is the style in effect
 *  around `flat`. */
export function flatParts(flat: Element, around: StyleContext, kept: KeptText, onWarn?: (m: string) => void): FlatPart[] {
  const out: FlatPart[] = [];
  const walk = (el: Element, outer: StyleContext): void => void nested(onWarn, () => {
    const style = deriveStyle(outer, el);
    const hidden = visibilityHides(style);
    const preserve = kept.preserved.has(el);
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === 1 && !leftOutOfText(child as Element)) walk(child as Element, style);
      const text = isCharacterData(child) ? kept.get(child) : '';
      if (!text) continue;
      const last = out.at(-1);
      if (last?.hidden === hidden && last.preserve === preserve) last.text += text;
      else out.push({ text, hidden, preserve });
    }
  });
  walk(flat, around);
  return out;
}
