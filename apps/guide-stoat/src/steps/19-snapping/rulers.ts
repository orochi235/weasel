import { useMemo } from 'react';
import { PIXELS, type FeaturePreset, type UnitScope } from '@weasel-js/core';
import { createGuidesLayer, createRulers, guideSnapSource, useGuides, type Rulers } from '@weasel-js/guides';

/** The document's unit scope. A world unit is a pixel at 100%, so the rulers count in pixels. */
const DOCUMENT_UNITS: UnitScope = { system: PIXELS };

/** Rulers for one canvas, and the preset that puts them on it: the rulers' entry, which turns a drag off a ruler
 *  into a guide, the layer that draws the guides, and the snap source that makes them targets. The guides live in a
 *  store of their own, outside the document, so `clearGuides` is how the app drops them when it opens another
 *  document: placed over one document, they would go on drawing and snapping in the next, and the load has already
 *  dropped the history entries that would undo them. Clearing them is not itself an entry. */
export function useRulers(): { rulers: Rulers; preset: FeaturePreset; clearGuides: () => void } {
  const { addGuide, removeGuide, getGuides, clearGuides, subscribe } = useGuides();
  return useMemo(() => {
    const rulers = createRulers({ guides: { addGuide, removeGuide, getGuides }, root: DOCUMENT_UNITS });
    // The guide a drag is moving is drawn by the rulers, where it is going, and left out here.
    const layer = createGuidesLayer({ getGuides: () => rulers.settled(getGuides()), subscribe, extent: 'full' });
    const preset: FeaturePreset = {
      id: 'stoat.rulers',
      label: 'Rulers and guides',
      contributions: [rulers.contribution],
      layers: { guides: { layer, after: 'scene' } },
      snapSources: [guideSnapSource({ getGuides })],
    };
    return { rulers, preset, clearGuides };
  }, [addGuide, removeGuide, getGuides, clearGuides, subscribe]);
}
