import type { LoupeModel, LoupeSurface } from '@weasel-js/loupe';
import type { Hud } from '../hud';
import type { WindowWidget } from '../widgets/window/window';
import type { ContentWatch } from './contentWatch';
import type { PixelReadback } from './pixelReadback';

/** Reads only after paint, ahead of the model's own landed-frame color sampling. */
export function watchLoupeFrames(
  subscribe: Hud['subscribeFrame'], win: WindowWidget, pixels: PixelReadback, watch: ContentWatch,
  getModel: () => LoupeModel, covers: LoupeSurface['covers'], hasSource: boolean, requestRedraw: () => void,
) {
  let refreshAsked = false;
  let colorWanted = true;
  let colorPending = false;
  const changed = () => {
    if (getModel().mode === 'pixel') pixels.want();
    else colorWanted = true;
  };

  let wasHidden = win.hidden;
  let capturedSize: { width: number; height: number } | undefined;
  const unsubscribe = subscribe(() => {
    const model = getModel();
    // A window taken off the HUD takes its loupe with it, on the frame its removal asks for.
    if (win.disposed === true) { model.dispose(); return; }
    pixels.land();
    // Shown or hidden, the lens reads its aim afresh: a hidden one reads nothing.
    const shownChanged = win.hidden !== wasHidden;
    wasHidden = win.hidden;
    if (watch.changed() || refreshAsked || shownChanged) {
      refreshAsked = false;
      changed();
      model.resample();
    }
    if (win.hidden) return;
    if (model.mode === 'vector') {
      if (!hasSource && colorWanted && !colorPending && !covers(model.aim)) {
        colorWanted = false;
        colorPending = pixels.readColor(model.aim, () => {
          colorPending = false;
          if (model.mode !== 'vector' || win.hidden) return;
          if (colorWanted) requestRedraw();
          else model.resample();
        });
      }
      return;
    }
    const rect = win.contentRect;
    if (capturedSize?.width !== rect.width || capturedSize.height !== rect.height) pixels.want();
    if (!pixels.due()) return;
    capturedSize = rect;
    pixels.read(model.aim, rect.width, rect.height, model.factor);
  });

  return {
    unsubscribe,
    changed,
    refresh() { refreshAsked = true; requestRedraw(); },
  };
}
