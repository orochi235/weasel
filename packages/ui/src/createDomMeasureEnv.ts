import { cssString, fontFamilies, isGenericFamily } from '@weasel-js/font';
import type { Ref } from 'react';
import type { MeasureEnv } from '@weasel-js/ui-logic';
import { measureContextIn } from './measureContext';

/**
 * A DOM {@link MeasureEnv}: tokens as `element` computes them, so a theme or a per-instance override in scope there
 * is read, text measured by the browser's own fonts on a canvas, and the direction it computes. Measure from any element inside the themed
 * root, or read its inline declarations before it is mounted. In a document with no window (one `createHTMLDocument` made) no token or family
 * is set.
 */
export function createDomMeasureEnv(element: Element): MeasureEnv {
  const view = element.ownerDocument.defaultView;
  const style = view && (element.isConnected
    ? view.getComputedStyle(element)
    : (element as HTMLElement | SVGElement).style);
  return {
    token(name) {
      const v = style?.getPropertyValue(name).trim() ?? '';
      return v === '' ? undefined : v;
    },
    family() {
      return style?.fontFamily || undefined;
    },
    direction() {
      return style?.direction === 'rtl' ? 'rtl' : 'ltr';
    },
    text(text, font) {
      const context = measureContextIn(element.ownerDocument);
      if (!context) return { width: 0, ascent: font.size * 0.8, descent: font.size * 0.2 };
      context.font = `${font.style ?? 'normal'} ${font.weight ?? 400} ${font.size}px ${cssFamilyList(font.family ?? 'sans-serif')}`;
      const m = context.measureText(text);
      const extent = { width: m.width, ascent: m.fontBoundingBoxAscent, descent: m.fontBoundingBoxDescent };
      return trimsToCaps(element) ? { ...extent, capHeight: context.measureText('H').actualBoundingBoxAscent } : extent;
    },
  };
}

/** The CSS font-family list `list` written out again with each name quoted, so an escape it holds (`\41 rial`)
 *  reads as the name it denotes rather than as part of one. A generic keyword and a function like `var()` stay
 *  bare. */
function cssFamilyList(list: string): string {
  const entries = fontFamilies(list).map((name) => (isGenericFamily(name) || /^[\w-]+\(/.test(name) ? name : cssString(name)));
  return entries.length === 0 ? 'sans-serif' : entries.join(', ');
}

/** Whether this browser trims a label to its capitals, as theme's `capText` asks; one that cannot sets the whole line. */
function trimsToCaps(element: Element): boolean {
  return element.ownerDocument.defaultView?.CSS?.supports?.('text-box', 'trim-both cap alphabetic') ?? false;
}

/** Where a DOM component on the measure/draw contract mounts: the target its `draw` takes. */
export interface DomTarget<E extends Element> {
  readonly ref?: Ref<E>;
}
