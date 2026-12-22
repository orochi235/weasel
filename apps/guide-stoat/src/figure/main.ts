import { registerFont, registerFontOutlines } from '@weasel-js/core/renderer';
import { FIGURE_FACE, renderFigure } from './renderFigure';

/** The page scripts/guide-figures.mjs drives: it waits for `ready`, then calls `renderFigure` once per figure. */
declare global {
  interface Window {
    renderFigure: typeof renderFigure;
    figureFontsReady: Promise<unknown>;
  }
}

const url = (file: string) => `${import.meta.env.BASE_URL}inter/${file}`;
const { family, ...variant } = FIGURE_FACE;
// Eager rather than lazy, as the app shell registers it: a figure is measured once, so it must not measure before the face lands.
registerFontOutlines(family, variant, url('inter.ttf'));
window.figureFontsReady = registerFont(family, variant, url('inter.json'), url('inter.png'));
window.renderFigure = renderFigure;
