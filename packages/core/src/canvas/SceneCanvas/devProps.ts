import type { DebugFlags } from '../../debug/types';

/** `<SceneCanvas>`'s development aids: its HUDs, the debug overlay and the test hook. */
export interface SceneCanvasDevProps {
  /** Dev HUD: a fixed-position widget showing live cursor coords in both viewport
   *  (client) and canvas (world) frames. */
  cursorCoordsHud?: boolean;
  /** Dev HUD: a fixed-position widget listing the ids `pickEvery(world)` returns under
   *  the cursor. */
  pickHud?: boolean;
  /**
   * The debug overlay: `<Canvas debug>`'s config, plus `slops: true` for
   * translucent halos at every affordance hit zone. `false` turns it off;
   * absent reads `?debug=…` from the URL, as `<Canvas>` does.
   */
  debug?: (DebugFlags & { slops?: boolean }) | false;
  /**
   * Dev HUD: when true (or object), mounts a fixed-position widget below
   * the pick HUD showing the active modality mode, active-slot tool, and
   * hotkey stack. Pass `{ modeId }` to populate the mode line.
   */
  modalityHud?: boolean | { modeId?: string };

  /** Whether this canvas may answer `window.__weaselTest` under `?test=1`. A kit's own chrome canvas passes `false`,
   *  so it never stands in for the document. Default `true`. */
  testHook?: boolean;
}
