import type { AnnotationsCapability, AnnotationTarget, CaptureSource, ContentWindow, TrialInfo } from '@weasel-js/labkit';
import { REPLACED_CSS } from './captureReplaced';
import { writeAll } from './captureMeasure';
import { keptRules } from './captureSheets';
import { type Baselines, createBaselines, MOTION } from './captureBaseline';
import { embedResources } from './captureEmbed';
import { FLAT_CSS, FLAT_LAYER } from './captureFlat';
import { copyCapture } from './captureShadow';
import type { StoryHosts } from './storyHosts';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Where a story host's content is: the box its scroller scrolls, and the part of that the host shows. */
export interface StoryBox {
  /** The scrolled content's size, never smaller than the host's own box. */
  content: { width: number; height: number };
  /** The host's layout box, at its offset into the content, measured from the content's left and top edges. */
  shown: ContentWindow;
}

/** A story host's box, and where in it its scroller's content starts and the size it is laid out in, which the capture lays the copy out by. */
interface StoryGeometry {
  box: StoryBox;
  /** The scroller's area less its scrollbars, at its raw scroll offset back from where the host shows it. */
  laid: { x: number; y: number; width: number; height: number };
  /** The width the host has for its scroller. */
  room: number;
}

/**
 * Measures `host` once, in its content's coordinates. Right to left, `scrollLeft` runs from 0 at the content's right
 * edge into negatives, so the offset from the left edge adds the width that spills past it; a scrollbar on the left
 * (`clientLeft`) puts the host's own edge that much before the part the scroller shows. Layout sizes, which a zoomed
 * stage leaves alone.
 */
function measureStory(host: HTMLElement | null): StoryGeometry {
  const w = Math.max(1, host?.offsetWidth ?? 0);
  const h = Math.max(1, host?.offsetHeight ?? 0);
  const scroller = host?.querySelector<HTMLElement>(':scope > .fg-story__scroll') ?? null;
  const scroll = { left: scroller?.scrollLeft ?? 0, top: scroller?.scrollTop ?? 0 };
  const scrollWidth = scroller?.scrollWidth ?? 0;
  const client = { width: scroller?.clientWidth || w, height: scroller?.clientHeight || h };
  const rtl = !!scroller && getComputedStyle(scroller).direction === 'rtl';
  const left = rtl ? scroll.left + Math.max(scrollWidth, client.width) - client.width : scroll.left;
  return {
    box: {
      content: { width: Math.max(w, scrollWidth), height: Math.max(h, scroller?.scrollHeight ?? 0) },
      shown: { x: left - (scroller?.clientLeft ?? 0), y: scroll.top - (scroller?.clientTop ?? 0), width: w, height: h },
    },
    laid: { x: (scroller?.clientLeft ?? 0) - scroll.left, y: (scroller?.clientTop ?? 0) - scroll.top, ...client },
    room: host?.clientWidth || w,
  };
}

/**
 * Measures `host` in its content's coordinates. The scroller fills the host, so a point of the content sits at the
 * same place in both once the scroll offset is taken off.
 */
export function storyBox(host: HTMLElement | null): StoryBox {
  return measureStory(host).box;
}

/** What the stand-in for the host's parent must not take from it: it lays out as if absent, and draws nothing of its own. */
const NOT_RESTATED = new Set(['display', 'content']);

/**
 * A stand-in for `host`'s parent, laid out as if absent, and the declarations giving it what a child of the parent
 * inherits, which fill as `baselines` settles.
 */
function parentStandIn(host: HTMLElement, baselines: Baselines): { stand: HTMLElement; inherited: readonly string[] } {
  const stand = host.ownerDocument.implementation.createHTMLDocument('').createElement('div');
  stand.setAttribute('data-fg-capture', '');
  stand.style.display = 'contents';
  const inherited: string[] = [];
  const parent = host.parentElement;
  if (!parent) return { stand, inherited };
  const lang = parent.closest('[lang]')?.getAttribute('lang');
  if (lang) stand.setAttribute('lang', lang);
  const live = baselines.sample(parent);
  baselines.compare(parent, { localName: 'div', namespaceURI: 'http://www.w3.org/1999/xhtml', attributes: [] }, (bare) => {
    // A property a bare child computes as the parent does is one it inherits, or one at its initial value either way.
    for (const [name, value] of live) {
      if (name.startsWith('--') || MOTION.test(name) || NOT_RESTATED.has(name)) continue;
      if (value === bare.get(name)) inherited.push(`${name}:${value};`);
    }
  });
  return { stand, inherited };
}

/** Preserves the live values of custom properties read by kept rules across changes in ancestry. */
function keepVars(host: HTMLElement, stand: HTMLElement, copies: ReadonlyMap<Element, Element>, vars: ReadonlySet<string>): void {
  if (vars.size === 0) return;
  const names = [...vars];
  const sources = new Map<Element, Element>();
  for (const [el, out] of copies) sources.set(out, el);
  const held = new Map<Element, string[]>();
  const valuesOf = (el: Element) => {
    const known = held.get(el);
    if (known) return known;
    const style = getComputedStyle(el);
    const values = names.map((name) => style.getPropertyValue(name).trim());
    held.set(el, values);
    return values;
  };
  const write = (el: Element, out: Element, above: readonly string[]) => {
    if (!('style' in out)) return;
    valuesOf(el).forEach((value, i) => {
      if (value !== above[i]) (out as HTMLElement).style.setProperty(names[i]!, value || 'initial');
    });
  };
  const { parentElement } = host;
  if (parentElement) write(parentElement, stand, []);
  for (const [el, out] of copies) {
    let above: Element | null = parentElement;
    for (let parent = out.parentElement; parent; parent = parent.parentElement) {
      const source = sources.get(parent);
      if (source) {
        above = source;
        break;
      }
    }
    write(el, out, above ? valuesOf(above) : []);
  }
}

/** The background `host` paints, for a backdrop behind its whole content rather than only the window the host shows. */
function backdropCss(host: HTMLElement): string {
  const style = getComputedStyle(host);
  return ['background-color', 'background-image', 'background-size', 'background-repeat', 'background-position']
    .map((name) => [name, style.getPropertyValue(name)] as const)
    .filter(([, value]) => value)
    .map(([name, value]) => `${name}:${value};`)
    .join('');
}

/** Lays the copies of `host` and its scroller out for a picture of all the content, over what they compute live. */
function layOut(copy: HTMLElement, scroller: Element | undefined, { box: { shown }, laid, room }: StoryGeometry): void {
  const sized = (width: number, height: number) => ({
    'box-sizing': 'border-box',
    width: `${width}px`,
    height: `${height}px`,
    'min-width': '0',
    'min-height': '0',
    'max-width': 'none',
    'max-height': 'none',
    overflow: 'visible',
  });
  // The host is the size container cells sized in `cqb` read: its copy keeps the host's size, where the host's window
  // was, for the overlays it holds beside the scroller to stay where they were drawn over the content.
  writeAll(copy, {
    ...sized(shown.width, shown.height),
    // Keeps the scroller's margins in.
    display: 'flow-root',
    margin: '0',
    position: 'relative',
    inset: 'auto',
    transform: 'none',
    rotate: 'none',
    scale: 'none',
    translate: `${shown.x}px ${shown.y}px`,
    contain: 'none',
    background: 'none',
    // Pending only hides the host from view until its fonts have painted; a still picture has no jump to hide.
    opacity: '1',
  });
  if (!scroller) return;
  // The scroller lays its content out in the area it showed it in, less any scrollbar, back by its scroll offset, so the
  // content's left and top edges are the picture's, at the offsets the marks were placed at. Margins do it, since a
  // transform or a position would hold the overlays that stood still over the content. They add up to the room there is,
  // which leaves none to be dropped, in either direction of text, and what follows the scroller in place.
  writeAll(scroller as HTMLElement, {
    ...sized(laid.width, laid.height),
    margin: `${laid.y}px ${room - laid.width - laid.x}px ${-laid.y}px ${laid.x}px`,
  });
}

/**
 * A story host's whole content as an SVG picture, however far it scrolls: its DOM inside a `<foreignObject>`, each
 * element with what it computes live written on it, the host's copy at the host's size and its content spilling out
 * unscrolled. The copy sits in a stand-in for the host's parent, which hands down what the parent does.
 * The story is read whole before this first waits, for what it names by URL to be embedded.
 */
export async function captureHost(host: HTMLElement): Promise<Extract<CaptureSource, { kind: 'svg' }>> {
  const doc = host.ownerDocument;
  const geometry = measureStory(host);
  const { content } = geometry.box;
  const { width: w, height: h } = content;
  const baselines = createBaselines(doc);
  const { stand, inherited } = parentStandIn(host, baselines);
  const scroller = host.querySelector<HTMLElement>(':scope > .fg-story__scroll');
  const { copy, copies, rules } = copyCapture(host, baselines, scroller);
  const kept = keptRules(host, copies);
  keepVars(host, stand, copies, kept.vars);
  layOut(copy, scroller ? copies.get(scroller) : undefined, geometry);
  const backdropStyle = backdropCss(host);
  // Kept rules may size a part in `rem`, and the picture's root is the `<svg>`.
  const rootSize = getComputedStyle(doc.documentElement).fontSize || '16px';
  baselines.settle();
  const isolation = doc.createElement('style');
  isolation.textContent = `@layer ${FLAT_LAYER}{${FLAT_CSS}\n${rules.join('\n')}}`;
  const style = doc.createElement('style');
  style.textContent = [
    kept.css,
    REPLACED_CSS,
    `[data-fg-capture]{${inherited.join('')}}`,
    `[data-fg-capture] > [data-fg-backdrop]{position:absolute;left:0;top:0;width:${w}px;height:${h}px;${backdropStyle}}`,
  ].join('\n');
  const backdrop = doc.createElement('div');
  backdrop.setAttribute('data-fg-backdrop', '');
  stand.append(isolation, style, backdrop, copy);
  await embedResources(stand, doc);
  // XML, not HTML: an `<svg>` base is parsed again as XML, where `<br>` and friends have to be closed.
  const markup = new XMLSerializer().serializeToString(stand);
  return {
    kind: 'svg',
    // The size an out-of-view host shows only once rendered for the capture, so the export and its marks follow it.
    content,
    markup: `<svg xmlns="${SVG_NS}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="font-size:${rootSize}"><foreignObject x="0" y="0" width="${w}" height="${h}">${markup}</foreignObject></svg>`,
  };
}

/**
 * The story's host as the one region of a trial that takes marks. Marks live in the coordinates of the content the
 * host scrolls, so they move with it, and an export draws them over a capture of all of that content.
 */
export function storyMarks(hosts: StoryHosts): Omit<AnnotationsCapability, 'targets'> & {
  targets: (state: unknown, config: unknown, trial: Omit<TrialInfo, 'mount'>) => readonly AnnotationTarget[];
} {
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
            const host = ref.current;
            const release = await hosts.show(trial.id);
            try {
              if (!host) throw new Error('[forge] the story has no host to capture');
              // The marks are this story's: a trial that swapped stories while it rendered has none of the new one's.
              if (ref.current !== host) throw new Error('[forge] the story changed while its capture waited');
              return await captureHost(host);
            } finally {
              release();
            }
          },
        },
      ];
    },
  };
}
