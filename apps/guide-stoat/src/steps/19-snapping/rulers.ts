import { useMemo } from 'react';
import { type FeaturePreset } from '@weasel-js/core';
import { PIXELS, type UnitScope } from '@weasel-js/quantity';
import { createGuidesLayer, createRulers, guideSnapSource, useGuides, type Rulers } from '@weasel-js/guides';

/** The document's unit scope. A world unit is a pixel at 100%, so the rulers count in pixels. */
const DOCUMENT_UNITS: UnitScope = { system: PIXELS };

/** Rulers for one canvas, and two presets. `preset` holds the rulers' entry, which turns a drag off a ruler into a
 *  guide, and goes on the one canvas the strips cover. `guides` holds the layer that draws the guides and the snap
 *  source that makes them targets: the guides are the document's, so every canvas showing it takes this one. The
 *  guides live in a store of their own, outside the document, so `clearGuides` is how the app drops them when it
 *  opens another document: placed over one document, they would go on drawing and snapping in the next, and the load
 *  has already dropped the history entries that would undo them. Clearing them is not itself an entry. */
export function useRulers(): { rulers: Rulers; preset: FeaturePreset; guides: FeaturePreset; clearGuides: () => void } {
  const { addGuide, removeGuide, getGuides, clearGuides, subscribe } = useGuides();
  return useMemo(() => {
    const rulers = createRulers({ guides: { addGuide, removeGuide, getGuides }, root: DOCUMENT_UNITS });
    // The guide a drag is moving is drawn by the rulers, where it is going, and left out here.
    const layer = createGuidesLayer({ getGuides: () => rulers.settled(getGuides()), subscribe, extent: 'full' });
    const preset: FeaturePreset = {
      id: 'stoat.rulers',
      label: 'Rulers',
      contributions: [rulers.contribution],
    };
    const guides: FeaturePreset = {
      id: 'stoat.guides',
      label: 'Guides',
      layers: { guides: { layer, after: 'scene' } },
      snapSources: [guideSnapSource({ getGuides })],
    };
    return { rulers, preset, guides, clearGuides };
  }, [addGuide, removeGuide, getGuides, clearGuides, subscribe]);
}
