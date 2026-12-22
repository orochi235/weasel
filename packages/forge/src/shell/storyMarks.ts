import type { AnnotationsCapability, AnnotationTarget, CaptureSource, ContentWindow, TrialInfo } from '@weasel-js/labkit';
import { cssRulesOf, sheetsOf } from '../frame/cssVarUse';
import { scanCssVars } from '../frame/cssVars';
import { FLAT_LIVE_STATE_CSS, LIVE_STATE_CSS, liveCss } from './captureLive';
import { FLAT_CSS, FLAT_LAYER } from './captureBaseline';
import { copyCapture } from './captureShadow';
import type { StoryHosts } from './storyHosts';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Every rule the document can read, its adopted sheets' included. A cross-origin sheet refuses, and is skipped. */
function documentCss(doc: Document): string {
  return sheetsOf(doc)
    .flatMap((sheet) => Array.from(cssRulesOf(sheet) ?? [], liveCss))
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

/**
 * A story host's whole content as an SVG picture, however far it scrolls: its DOM inside a `<foreignObject>`, with
 * the document's stylesheets beside it, and the host's copy at the host's size with its content spilling out unscrolled.
 *
 * The capture root is a `<div>`, so nothing a rule hangs off `:root`, `html` or `body` reaches the story — hence the
 * custom properties, as they resolve on the host, restated on the root: theme tokens travel by them.
 */
export function captureHost(host: HTMLElement): Extract<CaptureSource, { kind: 'svg' }> {
  const doc = host.ownerDocument;
  const { content, shown } = storyBox(host);
  const { width: w, height: h } = content;
  const root = doc.createElement('div');
  root.setAttribute('data-fg-capture', '');
  const tokens = scanCssVars(doc, undefined, host)
    .filter((v) => v.value)
    .map((v) => `${v.name}: ${v.value};`)
    .join('');
  const { copy, shadowRules } = copyCapture(host);
  // Pending only hides the host from view until its fonts have painted; a still picture has no jump to hide.
  copy.removeAttribute('data-pending');
  const isolation = doc.createElement('style');
  isolation.textContent = `@layer ${FLAT_LAYER}{${FLAT_CSS}
${FLAT_LIVE_STATE_CSS}
${shadowRules.join('\n')}}`;
  const style = doc.createElement('style');
  style.textContent = [
    documentCss(doc),
    LIVE_STATE_CSS,
    `[data-fg-capture]{${tokens}}`,
    // The host is the size container cells sized in `cqb` read: its copy keeps the host's size and lets the content
    // spill, so the cells lay out as they do live, at the offsets the marks were placed at.
    `[data-fg-capture] > .fg-story{width:${shown.width}px;height:${shown.height}px;contain:none;overflow:visible}`,
    '[data-fg-capture] > .fg-story > .fg-story__scroll{overflow:visible}',
  ].join('\n');
  root.append(isolation, style, copy);
  // XML, not HTML: an `<svg>` base is parsed again as XML, where `<br>` and friends have to be closed.
  const inner = new XMLSerializer().serializeToString(root);
  return {
    kind: 'svg',
    // The size an out-of-view host shows only once rendered for the capture, so the export and its marks follow it.
    content,
    markup: `<svg xmlns="${SVG_NS}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">${inner}</foreignObject></svg>`,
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
