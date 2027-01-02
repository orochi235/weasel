/** What a HUD's widgets need from whatever is hosting it: a way to ask for a
 *  repaint, and a way to be told when one landed. `attachHud` supplies this
 *  from a canvas and registers the HUD's render layer there itself; a host
 *  bound with `hud.bind` gets redraw requests and frames, never a layer. */
export interface HudHost {
  requestRedraw(): void;
  /** Run `fn` after every paint, on the frame that painted. Chrome that reads
   *  back pixels has to sample here: anywhere else the drawing buffer still
   *  holds the previous frame. Returns an unsubscribe. */
  subscribeFrame(fn: () => void): () => void;
  /** A client point (a DOM event's `clientX`/`clientY`) in the space the HUD draws in. Omitted, the two are taken
   *  as one. Null where the point maps nowhere in it, as while a transform flattens the canvas. */
  toCanvas?(client: { x: number; y: number }): { x: number; y: number } | null;
  /** The size of the space the HUD draws in, in its own units. */
  size?(): { width: number; height: number };
  /** The window the HUD's canvas is in, whose events reach it. */
  window?(): Window | null;
}

export const canvasBinding = new WeakMap<HudHost, { release(): void; painted(): boolean }>();
