import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { type RenderLayer, type SceneCanvasApi } from '@weasel-js/core';
import { useAction } from '@weasel-js/routing/react';
import { createLoupeCopyAction, createLoupeToggleAction, type LoupeMode } from '@weasel-js/loupe';
import { copyText, useLatest } from '@weasel-js/react';
import { toast } from '@weasel-js/ui/components/Toast';
import { loupeControlsSchema, loupePrefsSchema, type LoupeSettings, useHud, useLoupe, useThemeUiFont } from '@weasel-js/hud/react';
import { useIconRegistry } from '@weasel-js/icons/react';
import { icon } from './icons.gen';
import { drawPrefs, usePref } from './prefs';
import type { SchemaBinding } from './surfaces/types';
import { usePickColor } from './usePickColor';

/** Tells the user the clipboard did not take `hex`, and shows it so it can be copied by hand. */
function reportCopyRefused(hex: string): void {
  toast.warn(`${hex} was not copied`, { id: 'loupe-copy-refused', description: 'The browser would not let the page write to the clipboard.' });
}

const MODE_ICONS = { vector: icon('ui:vector'), pixel: icon('ui:pixels') } as const;
const PIN_ICON = icon('ui:pin');

interface LoupeState extends LoupeSettings {
  /** Hex under the aim point. Null until the pointer has moved over the canvas with the loupe showing. */
  color: string | null;
  /** Show or hide the lens, for this session. */
  setVisible(visible: boolean): void;
}

const LoupeContext = createContext<LoupeState | null>(null);

export interface LoupeProviderProps {
  canvasRef: { current: SceneCanvasApi | null };
  /** `canvasRef` is populated. The lens mounts only then: `useHud` and `createLoupe` read it in a mount effect and
   *  neither retries. */
  ready: boolean;
  /** Layers the loupe re-renders through its magnified inner view. */
  source: RenderLayer<unknown>[];
  children?: ReactNode;
}

/** Owns whether the loupe shows and the color it reads, for every control that shows them, and keeps the lens to
 *  them and to its mode and magnification, which are prefs. */
export function LoupeProvider({ canvasRef, ready, source, children }: LoupeProviderProps) {
  const [visible, setShown] = useState(loupeControlsSchema.children.on.default);
  const [mode] = usePref('loupe.mode');
  const [factor] = usePref('loupe.factor');
  const icons = useIconRegistry() ?? undefined;
  const settings = useMemo(
    (): LoupeSettings => ({ visible, mode, factor, ...(icons ? { icons, modeIcons: MODE_ICONS, pinIcon: PIN_ICON } : {}) }),
    [visible, mode, factor, icons],
  );
  const [color, setColor] = useState<string | null>(null);
  // A hidden lens reads nothing: the color it last read is not under any loupe now.
  const setVisible = useCallback((v: boolean) => {
    setShown(v);
    if (!v) setColor(null);
  }, []);

  const colorRef = useLatest(color);
  const hasColor = color !== null;
  // Rebuilt when `enabled` or `active` would answer otherwise: registry-drawn chrome re-reads them on a registration.
  const copy = useMemo(() => createLoupeCopyAction({
    color: () => (hasColor ? colorRef.current : null),
    write: copyText,
    refused: reportCopyRefused,
  }), [colorRef, hasColor]);
  useAction(copy);

  const toggle = useMemo(() => createLoupeToggleAction({ shown: () => visible, setShown: setVisible }), [visible, setVisible]);
  useAction(toggle);

  const state = useMemo((): LoupeState => ({ ...settings, color, setVisible }), [settings, color, setVisible]);

  return (
    <LoupeContext.Provider value={state}>
      {ready && <LoupeLens canvasRef={canvasRef} source={source} settings={settings} state={state} onColor={setColor} />}
      {children}
    </LoupeContext.Provider>
  );
}

function LoupeLens({ canvasRef, source, settings, state, onColor }: {
  canvasRef: LoupeProviderProps['canvasRef'];
  source: RenderLayer<unknown>[];
  settings: LoupeSettings;
  state: LoupeState;
  onColor: (hex: string | null) => void;
}) {
  const hud = useHud(canvasRef, { font: useThemeUiFont() });
  // Unmounted, the lens reads nothing, and says so.
  useEffect(() => () => onColor(null), [onColor]);
  const pickColor = usePickColor();
  useLoupe(canvasRef, hud, source, settings, {
    onColorChange: onColor,
    onPick: pickColor,
    onClose: () => state.setVisible(false),
    onModeChange: (mode) => drawPrefs().set('loupe.mode', mode),
    onFactorChange: (factor) => drawPrefs().set('loupe.factor', factor),
  });
  return null;
}

const NO_LOUPE: SchemaBinding = {};

const isLoupeMode = (value: unknown): value is LoupeMode => loupePrefsSchema.children.mode.options.some((o) => o.value === value);

/** The loupe asset's leaves bound to the loupe in scope: `on`, `mode`, `factor`, and `color`. Unbound outside a
 *  {@link LoupeProvider}. */
export function useLoupeBinding(): SchemaBinding {
  const state = useContext(LoupeContext);
  return useMemo((): SchemaBinding => {
    if (!state) return NO_LOUPE;
    return {
      values: {
        on: state.visible,
        mode: state.mode,
        factor: state.factor,
        ...(state.color ? { color: state.color } : {}),
      },
      onChange: (path, value) => {
        if (path === 'on') state.setVisible(value === true);
        else if (path === 'mode' && isLoupeMode(value)) drawPrefs().set('loupe.mode', value);
        else if (path === 'factor' && typeof value === 'number') drawPrefs().set('loupe.factor', value);
      },
    };
  }, [state]);
}
