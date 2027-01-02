import { composedParentOf } from '@weasel-js/gestures';
import { type LoupePoint, probeUnderLens } from '@weasel-js/labkit/loupe';
import { createPart } from '@weasel-js/registry';
import './loupe.css';
import { pseudoProbeRules } from './generatedPaint';
import { PROBE_ATTR } from './trialAt';

/** Whether `el` is drawn inside `within`, `within` itself included, looking out through every shadow root on the way. */
function isIn(within: Element, el: Element): boolean {
  for (let at: Element | null = el; at; at = composedParentOf(at)) if (at === within) return true;
  return false;
}

/** What a shadow root takes in while a probe hit-tests inside it: loupe.css's rule cannot reach into its tree. */
function probeSheet(doc: Document, rules: string): CSSStyleSheet | null {
  const Sheet = doc.defaultView?.CSSStyleSheet;
  if (!Sheet) return null;
  try {
    const sheet = new Sheet();
    sheet.replaceSync(rules);
    return sheet;
  } catch {
    return null;
  }
}
const shadowElementSheet = createPart((doc: Document) => probeSheet(doc, '* { pointer-events: auto !important; }'));
const shadowProbeSheet = createPart((doc: Document) => probeSheet(doc, `* { pointer-events: auto !important; }${pseudoProbeRules('*')}`));
const documentProbeSheet = createPart((doc: Document) =>
  probeSheet(doc, pseudoProbeRules(`:is([${PROBE_ATTR}], [${PROBE_ATTR}] *)`)),
);

/** Undoes what standing a tree up for a hit test changed, each exactly as it was. */
type Restore = () => void;

/**
 * Stand up elements whose author rules beat the probe sheet. Restore the original style attribute verbatim.
 */
function liftInline(tree: Element | ShadowRoot): Restore {
  const lifted: [HTMLElement, string | null][] = [];
  const all = tree.querySelectorAll<HTMLElement>('*');
  for (const el of tree.nodeType === Node.ELEMENT_NODE ? [tree as HTMLElement, ...all] : all) {
    if (!el.style || getComputedStyle(el).pointerEvents === 'auto') continue;
    lifted.push([el, el.getAttribute('style')]);
    el.style.setProperty('pointer-events', 'auto', 'important');
  }
  return () => {
    for (const [el, style] of lifted) {
      // Written before it is removed: Chromium holds an inline write back from the attribute, and removing one it has
      // not written yet leaves an empty `style` behind.
      el.setAttribute('style', style ?? '');
      if (style === null) el.removeAttribute('style');
    }
  };
}

/** Stands a shadow root's tree up for a hit test, as loupe.css does the document's, through a sheet it adopts meanwhile. */
function adopt(root: Document | ShadowRoot, sheet: CSSStyleSheet | null): Restore {
  if (!sheet || !root.adoptedStyleSheets) return () => {};
  const adopted = [...root.adoptedStyleSheets];
  root.adoptedStyleSheets = [...adopted, sheet];
  return () => { root.adoptedStyleSheets = adopted; };
}

function standUp(root: ShadowRoot, generated: boolean): Restore {
  const sheet = adopt(root, (generated ? shadowProbeSheet : shadowElementSheet)(root.ownerDocument));
  const inline = liftInline(root);
  return () => {
    inline();
    sheet();
  };
}

/**
 * The elements under a client point inside `within`, topmost first, `within` itself included. Inside a lens the layer takes
 * no pointer, so the hit test runs under labkit's `interior` probe, which stands the lens's interior up for it. A hit
 * with an open shadow root is preceded by what its root holds there, as labkit's `elementsBeneath` finds them; a closed
 * root is not reached.
 */
export function withStack<T>(within: Element, client: LoupePoint, read: (hit: () => readonly Element[]) => T, generated = false): T {
  return probeUnderLens(within, 'interior', () => {
    const held = within.getAttribute(PROBE_ATTR);
    within.setAttribute(PROBE_ATTR, '');
    const doc = within.ownerDocument;
    const restores = [liftInline(within)];
    if (generated) restores.push(adopt(doc, documentProbeSheet(doc)));
    const stood = new Set<ShadowRoot>();
    const hit = () => {
      const out: Element[] = [];
      const seen = new Set<Element>();
      const visit = (hits: readonly Element[]): void => {
        for (const element of hits) {
          if (seen.has(element) || !isIn(within, element)) continue;
          seen.add(element);
          const root = element.shadowRoot;
          if (root) {
            if (!stood.has(root)) {
              stood.add(root);
              restores.push(standUp(root, generated));
            }
            visit((root.elementsFromPoint?.(client.x, client.y) ?? []).filter((h) => h !== element && root.contains(h)));
          }
          out.push(element);
        }
      };
      visit(doc.elementsFromPoint?.(client.x, client.y) ?? []);
      return out;
    };
    try {
      return read(hit);
    } finally {
      for (const restore of restores.reverse()) restore();
      if (held === null) within.removeAttribute(PROBE_ATTR);
      else within.setAttribute(PROBE_ATTR, held);
    }
  });
}

export function stackIn(within: Element, client: LoupePoint): readonly Element[] {
  return withStack(within, client, (hit) => hit());
}
