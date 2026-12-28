import type { LoupeModel, LoupeSurface } from '@weasel-js/loupe';
import type { Hud } from '../hud';
import type { WindowWidget } from '../widgets/window/window';
import type { PixelReadback } from './pixelReadback';

/** What {@link watchLoupeFrames} reads for. */
export interface LoupeFramesHost {
  subscribe: Hud['subscribeFrame'];
  win: WindowWidget;
  pixels: PixelReadback;
  /** Everything the lens's reads depend on, as of the frame that landed. */
  readKey: () => string;
  model: () => LoupeModel;
  covers: LoupeSurface['covers'];
  /** Whether the last color sampled came from the framebuffer. */
  fellBack: () => boolean;
  requestRedraw: () => void;
}

/** Reads the canvas for a lens, only after a paint, ahead of the model's own landed-frame color sampling: once each
 *  time what a read depends on changes. */
export function watchLoupeFrames(host: LoupeFramesHost) {
  const { win, pixels, covers, requestRedraw } = host;
  let refreshAsked = false;
  /** What the last read was asked for; null where the next visible frame owes one whatever it finds. */
  let readFor: string | null = null;
  let owed = false;
  let colorPending = false;

  const readColor = (model: LoupeModel) => {
    if (!host.fellBack() || covers(model.aim)) return;
    colorPending = pixels.readColor(model.aim, (ok) => {
      colorPending = false;
      if (model.mode !== 'vector' || win.hidden) return;
      if (owed) requestRedraw();
      // A failed one is not tried again until something changes: the color stays unknown.
      else if (ok) model.resample();
    });
  };

  const unsubscribe = host.subscribe(() => {
    const model = host.model();
    pixels.land();
    if (win.hidden) {
      // A hidden lens reads nothing, and reads its aim afresh once shown.
      readFor = null;
      pixels.invalidate();
      model.resample();
      return;
    }
    const key = host.readKey();
    if (refreshAsked || key !== readFor) {
      refreshAsked = false;
      readFor = key;
      owed = true;
      pixels.invalidate();
      model.resample();
    }
    if (!owed || (model.mode === 'vector' ? colorPending : pixels.reading)) return;
    owed = false;
    if (model.mode === 'vector') { readColor(model); return; }
    const { width, height } = win.contentRect;
    pixels.read(model.aim, width, height, model.factor);
  });

  return {
    unsubscribe,
    /** Whether a read is wanted or in flight, so a color of `null` may only be one not known yet. */
    get reading() { return owed || colorPending || pixels.reading; },
    refresh() { refreshAsked = true; requestRedraw(); },
  };
}
