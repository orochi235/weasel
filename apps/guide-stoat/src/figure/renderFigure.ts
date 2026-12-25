import { createScene, placedPagesOf, type RectPose } from '@weasel-js/core';
import { DIAGRAM_THEMES, rendererMeasure, withDiagramRegistry, type DiagramTheme } from '@weasel-js/diagram';
import { addDocumentScene, documentSpecs, exportPageSvg, readDocument } from '@weasel-js/diagram-formats';
import { getAtlasFont } from '@weasel-js/font';
import { getOwn } from '@weasel-js/registry';
import { assertGlyphsCovered } from './figureGlyphs';

/** A figure as an SVG file, and what the reader or the export had to say about it. */
export interface RenderedFigure {
  svg: string;
  warnings: string[];
}

/** The one face the figure page registers, and so the only one a figure's SVG embeds. */
export const FIGURE_FACE = { family: 'sans-serif', weight: 400, style: 'normal' } as const;

const { paper, night } = DIAGRAM_THEMES as Record<'paper' | 'night', DiagramTheme>;

/**
 * The themes the guide's two color schemes draw figures in. Dark is night's colors on paper's line widths, so the
 * two drawings differ only in color and scripts/lib/guide-figure-schemes.mjs can merge them into one SVG.
 */
export const FIGURE_THEMES: Record<'light' | 'dark', DiagramTheme> = {
  light: paper,
  dark: {
    ...night,
    id: 'guide-night',
    roles: Object.fromEntries(Object.entries(night.roles).map(([id, role]) => {
      const { strokeWidth: _, ...rest } = role;
      const width = getOwn(paper.roles, id)?.strokeWidth;
      return [id, { ...rest, ...(width !== undefined ? { strokeWidth: width } : {}) }];
    })) as DiagramTheme['roles'],
  },
};

/**
 * Draw `source`, a Mermaid diagram, with weasel's own diagram and plot packages, and write its first page as SVG
 * with its text kept selectable and its faces embedded. `scheme` picks one of `FIGURE_THEMES`; unset, the default theme.
 * Rejects when a face fails to load, since its text could not be embedded.
 */
export async function renderFigure(source: string, scheme?: keyof typeof FIGURE_THEMES): Promise<RenderedFigure> {
  const read = await readDocument(source, 'figure.mmd');
  const document = scheme === undefined ? read.document : { ...read.document, theme: FIGURE_THEMES[scheme] };
  const { warnings } = read;
  const out = [...warnings];
  if (document.pages.length > 1) out.push(`the figure has ${document.pages.length} pages; only the first is drawn`);
  const scene = createScene<unknown, string, RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
  scene.untracked(() => addDocumentScene(scene, documentSpecs(document, { measure: rendererMeasure })));
  const page = placedPagesOf(scene)[0];
  if (page === undefined) throw new Error('the figure drew no page');
  // A face that failed to load leaves its text live, needing the viewer's fonts, so the figure fails rather than
  // publish. Other diagnostics, such as a stroke written as its outline, stay advisory.
  let fontLost: string | undefined;
  const svg = await exportPageSvg(scene, page, {
    text: 'embed',
    onDiagnostic: (d) => {
      if (d.kind === 'font') fontLost ??= d.message;
      else out.push(d.message);
    },
  });
  if (fontLost !== undefined) throw new Error(fontLost);
  const atlas = getAtlasFont(FIGURE_FACE.family, FIGURE_FACE.weight, FIGURE_FACE.style);
  if (atlas === null) throw new Error(`the figure face ${FIGURE_FACE.family} has not landed`);
  assertGlyphsCovered(svg, (cp) => atlas.font.charMap.has(cp));
  return { svg, warnings: out };
}
