import type { AnnotationsCapability, CaptureSource, ContentWindow } from '@weasel-js/labkit';
import { cssRulesOf, sheetsOf } from '../frame/cssVarUse';
import { scanCssVars } from '../frame/cssVars';
import type { StoryHosts } from './storyHosts';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Every rule the document can read, its adopted sheets' included. A cross-origin sheet refuses, and is skipped. */
function documentCss(doc: Document): string {
  return sheetsOf(doc)
    .flatMap((sheet) => Array.from(cssRulesOf(sheet) ?? [], (rule) => rule.cssText))
    .join('\n');
}

/** Where a story host's content is: the box its scroller scrolls, and the part of that the host shows. */
export interface StoryBox {
  /** The scrolled content's size, never smaller than the host's own box. */
  content: { width: number; height: number };
  /** The host's layout box, at the scroller's offset into the content. */
  shown: ContentWindow;
}

/**
 * Measures `host` in its content's coordinates. The scroller fills the host, so a point of the content sits at the
 * same place in both once the scroll offset is taken off. Layout sizes, which a zoomed stage leaves alone.
 */
export function storyBox(host: HTMLElement | null): StoryBox {
  const w = Math.max(1, host?.offsetWidth ?? 0);
  const h = Math.max(1, host?.offsetHeight ?? 0);
  const scroller = host?.querySelector<HTMLElement>(':scope > .fg-story__scroll') ?? null;
  return {
    content: { width: Math.max(w, scroller?.scrollWidth ?? 0), height: Math.max(h, scroller?.scrollHeight ?? 0) },
    shown: { x: scroller?.scrollLeft ?? 0, y: scroller?.scrollTop ?? 0, width: w, height: h },
  };
}

/** Pairs of each element `selector` finds in `source` with its counterpart in `copy`, a deep clone of it. */
function counterparts<E extends Element>(source: Element, copy: Element, selector: string): [E, E][] {
  const copies = copy.querySelectorAll<E>(selector);
  return Array.from(source.querySelectorAll<E>(selector), (el, i): [E, E] => [el, copies[i]!]);
}

/**
 * Writes each form control's live state onto its copy's attributes, which are all a clone and a serializer carry: what
 * was typed, ticked or picked. A password's value is left out, since the markup would hold it in the clear.
 */
function keepFormState(source: Element, copy: Element): void {
  for (const [el, out] of counterparts<HTMLInputElement>(source, copy, 'input')) {
    if (el.type === 'checkbox' || el.type === 'radio') out.toggleAttribute('checked', el.checked);
    else if (el.type !== 'password' && el.type !== 'file') out.setAttribute('value', el.value);
  }
  for (const [el, out] of counterparts<HTMLTextAreaElement>(source, copy, 'textarea')) out.textContent = el.value;
  for (const [el, out] of counterparts<HTMLOptionElement>(source, copy, 'option')) out.toggleAttribute('selected', el.selected);
}

/**
 * Swaps each canvas in `copy` for an `<img>` of its source's pixels, since a clone carries no bitmap. A canvas that
 * refuses to be read (drawn from another origin) stays a blank canvas.
 */
function keepCanvases(source: Element, copy: Element): void {
  for (const [el, out] of counterparts<HTMLCanvasElement>(source, copy, 'canvas')) {
    let src: string;
    try {
      src = el.toDataURL();
    } catch {
      continue;
    }
    const img = copy.ownerDocument.createElement('img');
    for (const { name, value } of Array.from(out.attributes)) img.setAttribute(name, value);
    // Styles written for `canvas` no longer match: the picture keeps the size the canvas was laid out at.
    img.style.width = `${el.offsetWidth}px`;
    img.style.height = `${el.offsetHeight}px`;
    img.setAttribute('src', src);
    out.replaceWith(img);
  }
}

/**
 * A story host's whole content as an SVG picture, however far it scrolls: its DOM inside a `<foreignObject>`, with
 * the document's stylesheets beside it, and the host's copy sized to the content so its scroller shows all of it.
 *
 * The capture root is a `<div>`, so nothing a rule hangs off `:root`, `html` or `body` reaches the story — hence the
 * custom properties, as they resolve on the host, restated on the root: theme tokens travel by them.
 */
export function captureHost(host: HTMLElement): Extract<CaptureSource, { kind: 'svg' }> {
  const doc = host.ownerDocument;
  const { width: w, height: h } = storyBox(host).content;
  const root = doc.createElement('div');
  root.setAttribute('data-fg-capture', '');
  const tokens = scanCssVars(doc, undefined, host)
    .filter((v) => v.value)
    .map((v) => `${v.name}: ${v.value};`)
    .join('');
  const style = doc.createElement('style');
  style.textContent = [
    documentCss(doc),
    `[data-fg-capture]{${tokens}}`,
    `[data-fg-capture] > .fg-story{width:${w}px;height:${h}px}`,
  ].join('\n');
  const copy = host.cloneNode(true) as HTMLElement;
  // Pending only hides the host from view until its fonts have painted; a still picture has no jump to hide.
  copy.removeAttribute('data-pending');
  keepFormState(host, copy);
  keepCanvases(host, copy);
  root.append(style, copy);
  // XML, not HTML: an `<svg>` base is parsed again as XML, where `<br>` and friends have to be closed.
  const inner = new XMLSerializer().serializeToString(root);
  return {
    kind: 'svg',
    markup: `<svg xmlns="${SVG_NS}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">${inner}</foreignObject></svg>`,
  };
}

/**
 * The story's host as the one region of a trial that takes marks. Marks live in the coordinates of the content the
 * host scrolls, so they move with it, and an export draws them over a capture of all of that content.
 */
export function storyMarks(hosts: StoryHosts): AnnotationsCapability<unknown, unknown> {
  return {
    targets: (_state, _config, trial) => {
      const ref = hosts.ref(trial.id);
      const { content, shown } = storyBox(ref.current);
      return [
        {
          id: 'story',
          ref,
          content,
          shown,
          // Out of view, a host holds no content; it is rendered for the capture rather than scrolled to, which
          // would move the reader's view.
          base: async () => {
            const release = await hosts.show(trial.id);
            try {
              if (!ref.current) throw new Error('[forge] the story has no host to capture');
              return captureHost(ref.current);
            } finally {
              release();
            }
          },
        },
      ];
    },
  };
}
