import type { AnnotationsCapability, AnnotationTarget, CaptureSource, ContentWindow, TrialInfo } from '@weasel-js/labkit';
import { sheetsOf } from '../frame/cssVarUse';
import { cssVarNames } from '../frame/cssVars';
import { REPLACED_CSS } from './captureReplaced';
import { liveConditions, liveSheetCss } from './captureSheets';
import { type Baselines, createBaselines, MOTION } from './captureBaseline';
import { FLAT_CSS, FLAT_LAYER } from './captureFlat';
import { STILL_CSS } from './captureMotion';
import { copyCapture } from './captureShadow';
import type { StoryHosts } from './storyHosts';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Every rule the document applies, its adopted sheets' included, as the live window decides it: a sheet or rule whose
 * media do not hold is left out, and an import's rules stand where it did. A cross-origin sheet refuses, and is skipped.
 */
function documentCss(doc: Document): string {
  const live = liveConditions(doc);
  return sheetsOf(doc)
    .map((sheet) => liveSheetCss(sheet, live))
    .filter(Boolean)
    .join('\n');
}

/** Where a story host's content is: the box its scroller scrolls, and the part of that the host shows. */
export interface StoryBox {
  /** The scrolled content's size, never smaller than the host's own box. */
  content: { width: number; height: number };
  /** The host's layout box, at its offset into the content, measured from the content's left and top edges. */
  shown: ContentWindow;
}

/** A story host's box, and its scroller's raw scroll offset and client size, which the capture lays the copy out by. */
interface StoryGeometry {
  box: StoryBox;
  scroll: { left: number; top: number };
  client: { width: number; height: number };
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
    scroll,
    client,
  };
}

/**
 * Measures `host` in its content's coordinates. The scroller fills the host, so a point of the content sits at the
 * same place in both once the scroll offset is taken off.
 */
export function storyBox(host: HTMLElement | null): StoryBox {
  return measureStory(host).box;
}

/** What a stand-in must not take from the live parent: it lays out as if absent, and draws nothing of its own. */
const NOT_RESTATED = new Set(['display', 'content']);

/** `el`'s line height as a child inherits it: a unitless one multiplies the child's own font size, though it computes in pixels here. */
function inheritedLineHeight(el: Element): string | undefined {
  if (typeof el.computedStyleMap !== 'function') return;
  return el.computedStyleMap().get('line-height')?.toString();
}

/**
 * Shallow stand-ins for `host`'s ancestors, outermost first, so the story's descendant rules (`.lk-root *`) match its
 * copy as they match it live. Each is its ancestor's tag and attributes, laid out as if absent. The innermost restates
 * what the host's parent computes and a child of it inherits: every inherited property, and each custom property the
 * document refers to, read on that one element. `inherited` fills as `baselines` settles. Made in a document of their
 * own, where a custom element's tag runs no constructor.
 */
function ancestorStandIns(host: HTMLElement, baselines: Baselines): { outer: Element; inner: HTMLElement; inherited: readonly string[] } {
  const doc = host.ownerDocument;
  const inert = doc.implementation.createHTMLDocument('');
  const chain: Element[] = [];
  for (let at = host.parentElement; at; at = at.parentElement) chain.unshift(at);
  const stands = chain.map((ancestor) => {
    const stand = inert.createElementNS(ancestor.namespaceURI, ancestor.localName);
    for (const attr of Array.from(ancestor.attributes)) stand.setAttributeNS(attr.namespaceURI, attr.name, attr.value);
    return stand;
  });
  if (stands.length === 0) stands.push(inert.createElement('div'));
  for (let i = 1; i < stands.length; i++) stands[i - 1]!.append(stands[i]!);
  const inner = stands.at(-1) as HTMLElement;
  const inherited: string[] = [];
  const parent = host.parentElement;
  if (parent) {
    const live = baselines.sample(parent);
    const lineHeight = inheritedLineHeight(parent);
    const vars = Array.from(cssVarNames(doc), (name) => [name, getComputedStyle(parent).getPropertyValue(name).trim()] as const);
    baselines.compare(parent, { localName: 'div', namespaceURI: 'http://www.w3.org/1999/xhtml', attributes: [] }, (bare) => {
      // A property a bare child computes as the parent does is one it inherits, or one at its initial value either way.
      for (const [name, value] of live) {
        if (name.startsWith('--') || MOTION.test(name) || NOT_RESTATED.has(name)) continue;
        // A color following `color` (`-webkit-text-fill-color`) follows each descendant's own.
        if (name !== 'color' && name.endsWith('color') && value === live.get('color')) continue;
        if (value === bare.get(name)) inherited.push(`${name}:${(name === 'line-height' && lineHeight) || value};`);
      }
      for (const [name, value] of vars) if (value) inherited.push(`${name}: ${value};`);
    });
  }
  for (const stand of stands) {
    const { style } = stand as HTMLElement;
    style?.setProperty('display', 'contents', 'important');
    // An ancestor's own animation would start over, and hand its first frame down.
    style?.setProperty('animation', 'none', 'important');
  }
  inner.setAttribute('data-fg-capture', '');
  return { outer: stands[0]!, inner, inherited };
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

/**
 * A story host's whole content as an SVG picture, however far it scrolls: its DOM inside a `<foreignObject>`, with
 * the document's stylesheets beside it, and the host's copy at the host's size with its content spilling out unscrolled.
 *
 * The copy sits in stand-ins for the host's ancestors, so the rules that reach it through them still do, and what
 * the parent hands down (fonts, line height, direction, theme tokens) is restated on the innermost: nothing a rule
 * hangs off `:root` reaches it otherwise.
 */
export function captureHost(host: HTMLElement): Extract<CaptureSource, { kind: 'svg' }> {
  const doc = host.ownerDocument;
  const { box, scroll, client } = measureStory(host);
  const { content, shown } = box;
  const { width: w, height: h } = content;
  const baselines = createBaselines(doc);
  const { outer, inner, inherited } = ancestorStandIns(host, baselines);
  const scroller = host.querySelector<HTMLElement>(':scope > .fg-story__scroll');
  const { copy, shadowRules } = copyCapture(host, baselines, scroller);
  const backdropStyle = backdropCss(host);
  baselines.settle();
  // Pending only hides the host from view until its fonts have painted; a still picture has no jump to hide.
  copy.removeAttribute('data-pending');
  const isolation = doc.createElement('style');
  isolation.textContent = `@layer ${FLAT_LAYER}{${FLAT_CSS}${STILL_CSS}
${shadowRules.join('\n')}}`;
  const style = doc.createElement('style');
  style.textContent = [
    documentCss(doc),
    REPLACED_CSS,
    // What the host's parent hands down, on the stand-in for it: a rule rather than inline, which keeps the inline
    // styles the restated elements' own.
    `[data-fg-capture]{${inherited.join('')}}`,
    // The host is the size container cells sized in `cqb` read: its copy keeps the host's size, where the host's window
    // was, for the overlays it holds beside the scroller to stay where they were drawn over the content.
    `[data-fg-capture] > .fg-story{width:${shown.width}px;height:${shown.height}px;contain:none;overflow:visible;translate:${shown.x}px ${shown.y}px;background:none}`,
    // The scroller lays its content out in the area it showed it in, less any scrollbar, and moves back by its scroll
    // offset, so the content's left and top edges are the picture's, at the offsets the marks were placed at.
    `[data-fg-capture] > .fg-story > .fg-story__scroll{overflow:visible;width:${client.width}px;height:${client.height}px;translate:${-scroll.left}px ${-scroll.top}px}`,
    `[data-fg-capture] > [data-fg-backdrop]{position:absolute;left:0;top:0;width:${w}px;height:${h}px;${backdropStyle}}`,
  ].join('\n');
  const backdrop = doc.createElement('div');
  backdrop.setAttribute('data-fg-backdrop', '');
  inner.append(isolation, style, backdrop, copy);
  // XML, not HTML: an `<svg>` base is parsed again as XML, where `<br>` and friends have to be closed.
  const markup = new XMLSerializer().serializeToString(outer);
  return {
    kind: 'svg',
    // The size an out-of-view host shows only once rendered for the capture, so the export and its marks follow it.
    content,
    markup: `<svg xmlns="${SVG_NS}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">${markup}</foreignObject></svg>`,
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
              return captureHost(host);
            } finally {
              release();
            }
          },
        },
      ];
    },
  };
}
