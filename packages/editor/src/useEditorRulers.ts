import type { RenderLayer, SnapSource } from '@weasel-js/core';
import {
  createGuidesLayer, createRulers, guideSnapSource, useGuides, type Rulers, type RulersOptions, type RulersSettings,
  type UseGuidesReturn,
} from '@weasel-js/guides';
import { useCallback, useMemo } from 'react';

/** What {@link useEditorRulers} reads: the rulers' settings and their setter, and how the rulers read the
 *  document. `root` and `lengths` are kept by identity, so pass constants. */
export interface EditorRulersOptions extends Pick<RulersOptions, 'root' | 'lengths' | 'origin' | 'size'> {
  /** A `rulersSchema` group's values, as the app's prefs hold them. */
  settings: RulersSettings;
  setSettings: (next: RulersSettings) => void;
}

/** The rulers, their guides, and the toggle between showing and hiding them. */
export interface EditorRulers {
  visible: boolean;
  toggle: () => void;
  /** Install its `contribution` on the canvas and draw `<Rulers>` over it while shown; null while hidden. */
  rulers: Rulers | null;
  /** The guides dragged off the rulers, drawn whether or not the rulers are shown. */
  layer: RenderLayer<unknown>;
  /** Snaps to those guides; hand it to the canvas's snapping. */
  snapSource: SnapSource;
  /** Where those guides are kept, each method the same for the component's life: for code that reads or puts back
   *  the whole list, or makes a guide change an undo step with the guide ops. */
  guides: Omit<UseGuidesReturn, 'guides'>;
}

/**
 * An editor's rulers and the guides dragged off them, shown while `settings.visible` is on. The guides live as
 * long as the component; a document does not save them. Each keeps its identity until its inputs change.
 */
export function useEditorRulers({ settings, setSettings, root, lengths, origin, size }: EditorRulersOptions): EditorRulers {
  const { visible } = settings;
  const { x, y } = origin ?? { x: 0, y: 0 };
  const { addGuide, removeGuide, getGuides, clearGuides, subscribe } = useGuides();
  const guides = useMemo(
    () => ({ addGuide, removeGuide, getGuides, clearGuides, subscribe }),
    [addGuide, removeGuide, getGuides, clearGuides, subscribe],
  );
  const rulers = useMemo(
    () => createRulers({
      guides: { addGuide, removeGuide, getGuides }, root,
      origin: { x, y }, ...(lengths !== undefined ? { lengths } : {}), ...(size !== undefined ? { size } : {}),
    }),
    [addGuide, removeGuide, getGuides, root, lengths, x, y, size],
  );
  const getSettledGuides = useCallback(() => rulers.settled(getGuides()), [rulers, getGuides]);
  const layer = useMemo(
    () => createGuidesLayer({ getGuides: getSettledGuides, subscribe, extent: 'full' }),
    [getSettledGuides, subscribe],
  );
  const snapSource = useMemo(() => guideSnapSource({ getGuides: getSettledGuides }), [getSettledGuides]);
  return {
    visible,
    toggle: () => setSettings({ ...settings, visible: !visible }),
    rulers: visible ? rulers : null,
    layer,
    snapSource,
    guides,
  };
}
