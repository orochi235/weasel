/** A glyph frame's fixed numbers and the markup layers a mark is drawn in: free of the geometry that cuts one. */
/** The side of the square every glyph is drawn on. */
export const ICON_FRAME = 20;
/** The stroke width a glyph is drawn at on its frame. */
export const ICON_STROKE = 1.5;

/** A square on the frame that a second glyph is drawn into. */
export interface IconBox {
  x: number;
  y: number;
  size: number;
}

/** Where each slot a second glyph can take sits. The center lands on a pixel center at 20px, and within a tenth of one at 16px. */
export const ICON_SLOTS = {
  mark: { x: 10.5, y: 10.5, size: 10 },
} as const satisfies Record<string, IconBox>;

/** Markup for a group: the attributes its `<g>` carries, and what it holds. */
export interface GlyphLayer {
  attrs: string;
  body: string;
}

/** What a renderer draws to set a mark on a subject, each layer on the mark's own 20×20 frame. */
export interface MarkLayers {
  /** Where the mark's frame sits on the subject's. */
  box: IconBox;
  /** The mark stroked at the subject's weight once scaled into `box`. */
  mark: GlyphLayer;
  /** Everything the subject is cut away under: the convex hull of the mark's ink, filled, grown by the band. */
  cut: GlyphLayer;
}

/** A layer as one `<g>`. */
export const layerMarkup = ({ attrs, body }: GlyphLayer): string => `<g ${attrs}>${body}</g>`;
