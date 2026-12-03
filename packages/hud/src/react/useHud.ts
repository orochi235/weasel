import { useEffect, useMemo, useRef, useState } from 'react';
import { useThemeOptional } from '@weasel-js/theme/react';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { createHud, type Hud } from '../hud';
import { attachHud, type AttachHudOptions } from '../attach';
import type { CanvasExtensionApi, SurfaceContribution } from '@weasel-js/core';
import { createHudContribution } from '../tool';

/**
 * Create a HUD, and — given the canvas's ref handle — attach it to that
 * canvas. Returns the Hud immediately (unbound); attaches in the effect of the
 * first commit that finds the canvas ref populated, so a canvas mounted later
 * attaches once this component renders again. Cleans up on unmount.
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
  const attachOptions = useAttachOptions(options.font);

  const attached = useRef<{ api: CanvasExtensionApi; options: AttachHudOptions; detach: () => void } | null>(null);
  // Every commit, not on deps: a canvas mounted after the first effect fills the same ref object and changes no dep.
  useEffect(() => {
    const api = canvasRef?.current ?? null;
    const was = attached.current;
    if (was?.api === api && was.options === attachOptions) return;
    was?.detach();
    attached.current = null;
    if (!api) return;
    attached.current = { api, options: attachOptions, detach: attachHud(api, hud, attachOptions) };
    api.requestRedraw();
  });
  useEffect(() => () => {
    attached.current?.detach();
    attached.current = null;
  }, []);

  return hud;
}

/** The attach options that follow the app's theme. Widgets are drawn into the
 *  canvas, so they can't inherit the cascade — handing them the resolved
 *  record is what keeps HUD chrome in step with a mode switch. */
function useAttachOptions(font: AttachHudOptions['font']): AttachHudOptions {
  const provided = useThemeOptional();
  // By value: an atlas written inline is a new object every render, and a new options object re-attaches the layer.
  const family = typeof font === 'string' ? font : undefined;
  const metricsUrl = typeof font === 'object' ? font.metricsUrl : undefined;
  const atlasUrl = typeof font === 'object' ? font.atlasUrl : undefined;
  return useMemo(() => {
    const stable = family ?? (metricsUrl !== undefined && atlasUrl !== undefined ? { metricsUrl, atlasUrl } : undefined);
    return {
      theme: provided?.resolved ?? resolveTheme(weaselTheme),
      ...(provided ? { tints: provided } : {}),
      ...(stable !== undefined ? { font: stable } : {}),
    };
  }, [provided, family, metricsUrl, atlasUrl]);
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
 * number of HUDs attached some other way.
 */
export function useHudContribution(
  hud?: Hud,
  options: Pick<AttachHudOptions, 'font'> = {},
): SurfaceContribution {
  const attachOptions = useAttachOptions(options.font);
  return useMemo(
    () => createHudContribution(hud, attachOptions),
    [hud, attachOptions],
  );
}
