import { useCallback, useState } from 'react';
import { rulersSchema } from '@weasel-js/guides';
import { pref, type PrefsStore } from '@weasel-js/prefs';
import { usePref, usePrefsStore } from '@weasel-js/prefs/react';
import { localStorageAdapter } from '@weasel-js/storage';

/** The overview's size in CSS pixels: a second canvas on the same scene, which the panels hold. */
export const OVERVIEW = { width: 240, height: 130 };

/** How narrow and how wide the panels beside the canvas may be, in CSS pixels: the width leaf's range. It is the room
 *  inside the sidebar's border and scrollbar, so at the least the overview still fits. The seam that drags it keeps
 *  within this, and within what the frame leaves. */
export const SIDE = { min: OVERVIEW.width, max: 480 };

/** Stoat's preferences: how this person likes to work, kept across reloads. What the document holds, such as the
 *  grid's spacing, stays in the document. The root's name titles the dialog that draws them. */
export const STOAT_PREFS = pref.group('Preferences', {
  grid: pref.group('Grid', {
    accentEvery: pref.number('Major line every', 5, {
      description: 'How many grid lines apart the darker lines are drawn.',
      min: 2, max: 10, step: 1,
    }),
  }),
  newBox: pref.group('New boxes', {
    fill: pref.color('Fill', '#fcbba1', { description: 'What the box tool fills a box with.' }),
    stroke: pref.color('Stroke', '#de2d26', { description: 'What the box tool outlines a box with.' }),
  }),
  panels: pref.group('Panels', {
    width: pref.number('Width', 260, { description: 'How wide the panels beside the canvas are, in pixels.', ...SIDE }),
  }),
  // Every leaf here is disabled while `snap.on` is off, except `snap.on` itself: the leaf a group's condition reads
  // is the group's switch.
  snap: pref.group('Snapping', {
    on: pref.boolean('Snap', true, { description: 'Snap a drag to the grid, guides, and other boxes.' }),
    toBoxes: pref.boolean('To other boxes', true, { description: "Line a dragged box up with its siblings' edges." }),
  }, { enableIf: { path: 'snap.on' } }),
  // --8<-- [start:rulers]
  // The rulers' own settings, mounted whole: their package reads the values this group holds.
  rulers: rulersSchema,
  // --8<-- [end:rulers]
});

/** A store over Stoat's preferences. */
export type StoatPrefs = PrefsStore<typeof STOAT_PREFS>;

/** One `localStorage` record per leaf, each under this prefix: `stoat.prefs.grid.accentEvery`. */
const STORE = { storage: localStorageAdapter, prefix: 'stoat.prefs.' };

/** The preferences, open while the calling component is mounted. Every component calling it shares one store. */
export function useStoatPrefs(): StoatPrefs {
  return usePrefsStore(STOAT_PREFS, STORE);
}

/** The panels' preferred width as the seam beside them drives it: a value and the edit callbacks the kit's
 *  `ResizeHandle` takes. A drag shadows the stored width until it ends, so a stream of pointer moves is one write to
 *  the store. */
export function useSideWidth(prefs: StoatPrefs) {
  const [stored, setStored] = usePref(prefs, 'panels.width');
  const [dragged, setDragged] = useState<number | null>(null);
  const commit = useCallback((next: number) => {
    setStored(next);
    setDragged(null);
  }, [setStored]);
  return { value: dragged ?? stored, onInput: setDragged, onChange: commit, onCancel: () => setDragged(null) };
}
