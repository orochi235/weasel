import { useCallback, useState } from 'react';
import { useEditorPrefs } from '@weasel-js/editor';
import { rulersSchema } from '@weasel-js/guides';
import { pref, type PrefsStore } from '@weasel-js/prefs';
import { usePref, usePrefsStore } from '@weasel-js/prefs/react';
import { localStorageAdapter } from '@weasel-js/storage';
import type { ColorModePreference } from '@weasel-js/theme';
import { OVERVIEW } from './overview';
import { SHELL_PREFS } from '../32-editor/shell';

/** How narrow and how wide the panels beside the canvas may be, in CSS pixels: the width leaf's range, and the
 *  range of the seam that drags it. It is the room inside the sidebar's border and scrollbar, which the stylesheet
 *  adds, so at the least the overview still fits. */
export const SIDE = { min: OVERVIEW.width, max: 480 };

// --8<-- [start:collapse-below-px]
/** A group whose longest side is under this many device pixels is drawn as its box, with nothing in it. */
export const COLLAPSE_BELOW_PX = 96;
// --8<-- [end:collapse-below-px]

/** Stoat's preferences: how this person likes to work, kept across reloads. What the document holds, such as the
 *  grid's spacing, stays in the document. The root's name titles the dialog that draws them. */
export const STOAT_PREFS = pref.group('Preferences', {
  // The values Stoat's theme is applied at, one leaf for each axis of the theme. They are this person's, so nothing of
  // them is in a saved file.
  appearance: pref.group('Appearance', {
    mode: pref.enum<ColorModePreference>('Color mode', 'dark', [
      { value: 'auto', label: 'Match system' },
      { value: 'light', label: 'Light' },
      { value: 'dark', label: 'Dark' },
    ], { description: "Light or dark chrome. The page stays white: its colors are the document's." }),
    density: pref.enum('Density', 'comfortable', ['compact', 'comfortable', 'roomy'], {
      description: 'How tall the controls are and how large their text is.',
    }),
  }),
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
  // --8<-- [start:large-prefs]
  // How the canvases draw a document too large to draw whole: two of the engine's techniques, each switched by a leaf,
  // and a readout of what each frame paints, which shows what switching one saves.
  large: pref.group('Large documents', {
    cull: pref.boolean('Skip what is off screen', true, {
      description: 'Paint only the nodes whose bounds meet the view, found through the visibility index.',
    }),
    collapse: pref.boolean('Collapse small groups', true, {
      description: `Draw a group under ${COLLAPSE_BELOW_PX} device pixels across as one filled box, without what is in it.`,
    }),
    readout: pref.boolean('Count what each frame paints', false, {
      description: 'Show how many nodes the last frame painted, mark each one, and time each layer.',
    }),
  }),
  // --8<-- [end:large-prefs]
  // The rulers' own settings, mounted whole: their package reads the values this group holds.
  rulers: rulersSchema,
  // Where the toolbars sit and which tab is open: both hidden from the dialog.
  shell: SHELL_PREFS,
});

/** A store over Stoat's preferences. */
export type StoatPrefs = PrefsStore<typeof STOAT_PREFS>;

/** One `localStorage` record per leaf, each under this prefix: `stoat.prefs.grid.accentEvery`. */
const STORE = { storage: localStorageAdapter, prefix: 'stoat.prefs.' };

/** The preferences, open while the calling component is mounted. Stoat calls it once, above the frame, and hands
 *  the frame the store. */
export function useStoatPrefs(): StoatPrefs {
  return usePrefsStore(STOAT_PREFS, STORE);
}

/** The store the frame was handed, for a component inside the frame. The frame holds a store of any schema, so the
 *  caller says which one it is. */
export function useShellPrefs(): StoatPrefs {
  const prefs = useEditorPrefs<typeof STOAT_PREFS>();
  if (!prefs) throw new Error('Boxes reads its preferences inside the <EditorShell> that holds them');
  return prefs;
}

/** The panels' width as the seam beside them drives it: what the kit's `ResizeHandle` takes. A drag shadows the
 *  stored width until it ends, so a stream of pointer moves is one write to the store. A stored width outside the
 *  range, from a version with another one, is read as the nearest in it. */
export function useSideWidth(prefs: StoatPrefs) {
  const [stored, setStored] = usePref(prefs, 'panels.width');
  const [dragged, setDragged] = useState<number | null>(null);
  const commit = useCallback((next: number) => {
    setStored(next);
    setDragged(null);
  }, [setStored]);
  const kept = Math.min(Math.max(stored, SIDE.min), SIDE.max);
  return { value: dragged ?? kept, ...SIDE, onInput: setDragged, onChange: commit, onCancel: () => setDragged(null) };
}
