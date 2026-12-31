import { useMemo } from 'react';
import { type FeaturePreset } from '@weasel-js/core';
import { PIXELS, type UnitScope } from '@weasel-js/quantity';
import { createGuidesLayer, createRulers, guideSnapSource, useGuides, type Rulers } from '@weasel-js/guides';

/** The document's unit scope, the outermost one. A world unit is a pixel at 100%, so the rulers count in pixels, and
 *  so does the inspector for a node in no container that says otherwise. */
export const DOCUMENT_UNITS: UnitScope = { system: PIXELS };

/** Rulers for one canvas, and two presets. `preset` holds the rulers' entry, which turns a drag off a ruler into a
 *  guide, so it goes with the strips on that canvas. `guides` holds the layer that draws the guides and the snap source
 *  that makes them targets, which stay while the strips are hidden, and which any other canvas on the same document
 *  can mount too, so a move there snaps to them as well. The guides live in a store of their own, outside the
 *  document, so a document put in the scene's place does not touch them: an app that opens one calls `clearGuides`,
 *  which is no undo step, as the load is none. */
export function useRulers(): { rulers: Rulers; preset: FeaturePreset; guides: FeaturePreset; clearGuides: () => void } {
  const { addGuide, removeGuide, clearGuides, getGuides, subscribe } = useGuides();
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
  }, [addGuide, removeGuide, clearGuides, getGuides, subscribe]);
}
