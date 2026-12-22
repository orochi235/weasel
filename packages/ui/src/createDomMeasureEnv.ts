import { serializeFontFamilies } from '@weasel-js/font';
import numeric from '@weasel-js/theme/numeric.module.css';
import type { Ref } from 'react';
import type { FontSpec, MeasureEnv } from '@weasel-js/ui-logic';
import { measureContextIn } from './measureContext';

/**
 * A DOM {@link MeasureEnv}: tokens as `element` computes them, so a theme or a per-instance override in scope there
 * is read, text measured with the browser's own fonts, and the direction it computes. Measure from any element inside the themed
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
      const prefix = `${font.style ?? 'normal'} ${font.weight ?? 400} ${font.size}px`;
      const family = serializeFontFamilies(font.family ?? '') || 'sans-serif';
      const doc = element.ownerDocument;
      const width = font.tabular || font.vertical ? layoutAdvance(doc, text, prefix, family, font) : undefined;
      const context = measureContextIn(doc);
      if (!context) return { width: width ?? 0, ascent: font.size * 0.8, descent: font.size * 0.2 };
      context.font = '10px sans-serif';
      context.font = `${prefix} sans-serif`;
      if (family !== 'sans-serif') context.font = `${prefix} ${family}`;
      const m = context.measureText(text);
      const extent = { width: width ?? m.width, ascent: m.fontBoundingBoxAscent, descent: m.fontBoundingBoxDescent };
      return trimsToCaps(element) ? { ...extent, capHeight: context.measureText('H').actualBoundingBoxAscent } : extent;
    },
  };
}

/** The canvas font shorthand cannot express these settings. */
function layoutAdvance(doc: Document, text: string, prefix: string, family: string, font: FontSpec): number | undefined {
  if (!doc.defaultView || !doc.body) return undefined;
  const probe = doc.createElement('span');
  Object.assign(probe.style, {
    all: 'initial',
    position: 'fixed',
    inset: '0 auto auto 0',
    visibility: 'hidden',
    whiteSpace: 'nowrap',
    inlineSize: 'max-content',
    font: `${prefix} ${family}`,
    lineHeight: '1',
    writingMode: font.vertical ? 'vertical-rl' : 'horizontal-tb',
  });
  // Its own element, since the box's inline `font` resets the figures the class asks for.
  const run = probe.appendChild(doc.createElement('span'));
  if (font.tabular) run.className = numeric.numeric!;
  run.style.fontFamily = 'inherit';
  run.textContent = text;
  doc.body.append(probe);
  try {
    const rect = probe.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return undefined;
    return font.vertical ? rect.height : rect.width;
  } finally {
    probe.remove();
  }
}

/** Whether this browser trims a label to its capitals, as theme's `capText` asks; one that cannot sets the whole line. */
function trimsToCaps(element: Element): boolean {
  return element.ownerDocument.defaultView?.CSS?.supports?.('text-box', 'trim-both cap alphabetic') ?? false;
}

/** Where a DOM component on the measure/draw contract mounts: the target its `draw` takes. */
export interface DomTarget<E extends Element> {
  readonly ref?: Ref<E>;
}
