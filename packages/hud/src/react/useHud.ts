import { useEffect, useMemo, useRef, useState } from 'react';
import { useThemeOptional } from '@weasel-js/theme/react';
import { createValueStore, type ValueStore } from '@weasel-js/registry';
import { createHud, type Hud } from '../hud';
import { attachStyledHud, hudStyleFor, type AttachHudOptions, type HudStyle } from '../attach';
import type { CanvasExtensionApi, SurfaceContribution } from '@weasel-js/core';
import { createStyledHudContribution } from '../tool';

/**
 * Create a HUD, and — given the canvas's ref handle — attach it to that
 * canvas. Returns the Hud immediately (unbound); attaches in the effect of the
 * first commit that finds the canvas ref populated, so a canvas mounted later
 * attaches once this component renders again. Cleans up on unmount.
 *
 * The HUD follows the app's theme in place: a mode switch restyles it without
 * re-attaching, so focus, an open menu, and a running edit survive it.
 *
 * Omit the ref when the HUD installs through {@link useHudContribution}
 * instead, which attaches it as part of the canvas's `ambient` entry.
 *
 * An app that has already registered a bitmap family should say so —
 * `useHud(ref, { font: 'sans-serif' })` — or the HUD fetches its own copy of
 * the same atlas.
 */
export function useHud(
  canvasRef?: { current: CanvasExtensionApi | null },
  options: Pick<AttachHudOptions, 'font'> = {},
): Hud {
  const [hud] = useState(() => createHud());
  const font = useHudFont(options.font);
  const style = useHudStyle();

  const attached = useRef<{ api: CanvasExtensionApi; font: AttachHudOptions['font']; detach: () => void } | null>(null);
  // Every commit, not on deps: a canvas mounted after the first effect fills the same ref object and changes no dep.
  useEffect(() => {
    const api = canvasRef?.current ?? null;
    const was = attached.current;
    if (was?.api === api && was.font === font) return;
    was?.detach();
    attached.current = null;
    if (!api) return;
    attached.current = { api, font, detach: attachStyledHud(api, hud, font, style) };
    api.requestRedraw();
  });
  useEffect(() => () => {
    attached.current?.detach();
    attached.current = null;
  }, []);

  return hud;
}

/** The font option by value: an atlas written inline is a new object every render, and a new font re-attaches. */
function useHudFont(font: AttachHudOptions['font']): AttachHudOptions['font'] {
  const family = typeof font === 'string' ? font : undefined;
  const metricsUrl = typeof font === 'object' ? font.metricsUrl : undefined;
  const atlasUrl = typeof font === 'object' ? font.atlasUrl : undefined;
  return useMemo(
    () => family ?? (metricsUrl !== undefined && atlasUrl !== undefined ? { metricsUrl, atlasUrl } : undefined),
    [family, metricsUrl, atlasUrl],
  );
}

/** The app's theme as a HUD style, in one store for the life of the component, which a theme change writes in
 *  place. Widgets are drawn into the canvas, so they can't inherit the cascade — handing them the resolved
 *  record is what keeps HUD chrome in step with a mode switch. */
function useHudStyle(): ValueStore<HudStyle> {
  const provided = useThemeOptional();
  const style = useMemo(() => hudStyleFor({ theme: provided?.resolved, ...(provided ? { tints: provided } : {}) }), [provided]);
  const [store] = useState(() => createValueStore(style));
  useEffect(() => { store.set(style); }, [store, style]);
  return store;
}

/**
 * The HUD's canvas entry — see {@link createHudContribution} for how the
 * routing works. Given a HUD, the entry also attaches it, so one `ambient`
 * entry installs the whole HUD:
 *
 * ```tsx
 * const hud = useHud();
 * const hudEntry = useHudContribution(hud, { font: 'sans-serif' });
 * <SceneCanvas ambient={[hudEntry]} … />
 * ```
 *
 * Without one it is input routing only, stateless (its actions resolve the hit
 * widget from the gesture's affordance payload), and one instance serves any
 * number of HUDs attached some other way. The entry follows the app's theme in
 * place, as {@link useHud} does, so a theme change keeps the same entry.
 */
export function useHudContribution(
  hud?: Hud,
  options: Pick<AttachHudOptions, 'font'> = {},
): SurfaceContribution {
  const font = useHudFont(options.font);
  const style = useHudStyle();
  return useMemo(() => createStyledHudContribution(hud, font, style), [hud, font, style]);
}
