import type { TextRenderer } from './markdownRenderer';

/** A `TextRenderer` with the size of what it draws, as `createMarkdownRenderer` returns one. */
export interface SizedTextRenderer {
  renderer: TextRenderer;
  width: number;
  height: number;
}

/** Visual options for `renderLabel`. */
export interface LabelOptions {
  align?: 'center' | 'left';
  fontSize?: number;
  /**
   * What draws the text. A sized renderer (`createMarkdownRenderer`'s result,
   * passed whole) sizes the pill too. A bare function is sized as the text
   * measures at `fontSize` on one line, so a caller whose function draws
   * anything else passes `width` and `height`.
   */
  renderText?: TextRenderer | SizedTextRenderer;
  /** Override the pill width (content width, excluding padding). */
  width?: number;
  /** Override the pill height (content height, excluding padding). */
  height?: number;
  /** Horizontal padding inside the pill. Default 4 (screen-pixel default). */
  padX?: number;
  /** Vertical padding inside the pill. Default 1 (screen-pixel default). */
  padY?: number;
  /** Corner radius of the pill background. Default 3 (screen-pixel default). */
  cornerRadius?: number;
}

/** Render a text label with a 75%-opaque black pill background and white text. */
export function renderLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  options: LabelOptions = {},
): void {
  const {
    align = 'center',
    fontSize = 13,
    renderText,
    width,
    height,
    padX = 4,
    padY = 1,
    cornerRadius = 3,
  } = options;

  ctx.save();
  try {
    ctx.font = `${fontSize}px sans-serif`;
    ctx.textBaseline = 'top';
    const sized = typeof renderText === 'object' ? renderText : undefined;
    const contentW = width ?? sized?.width ?? ctx.measureText(text).width;
    const contentH = height ?? sized?.height ?? fontSize;
    const w = contentW + padX * 2;
    const h = contentH + padY * 2;
    const rx = align === 'center' ? x - w / 2 : x - padX;

    // A Path2D, since save/restore does not cover the current path the caller may be building.
    const pill = new Path2D();
    pill.roundRect(rx, y - padY, w, h, cornerRadius);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fill(pill);

    ctx.textAlign = align === 'center' ? 'center' : 'left';
    const draw = sized ? sized.renderer : (typeof renderText === 'function' ? renderText : defaultLabelTextRenderer);
    draw(ctx, text, x, y);
  } finally {
    ctx.restore();
  }
}

/** Default `TextRenderer` used by `renderLabel`: white fill, no styling. */
export const defaultLabelTextRenderer: TextRenderer = (ctx, text, x, y) => {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(text, x, y);
};
