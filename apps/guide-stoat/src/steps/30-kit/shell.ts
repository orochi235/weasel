import { pref, type PrefBase } from '@weasel-js/prefs';
import type { DockSpec, ToolbarLayout } from '@weasel-js/ui/components/ToolbarDock';

/** The overview's largest size in CSS pixels: a second canvas on the same scene, showing every page. The
 *  sidebar keeps its width, and the overview's box narrows with a stacked sidebar that has less. */
export const OVERVIEW = { width: 240, height: 130 };

/** Where a toolbar may sit: along the top of the workspace, or along its foot. A row too long for the frame
 *  carries on onto another line. */
export const DOCKS: readonly DockSpec[] = [{ id: 'top', edge: 'top', wrap: true }, { id: 'bottom', edge: 'bottom', wrap: true }];

/** The toolbars, each id with the name its bar shows. */
export const TOOLBARS = { view: 'View', edit: 'Edit', history: 'History', file: 'File' } as const;
export type ToolbarId = keyof typeof TOOLBARS;

/** The sidebar's tabs, each id with the name its tab shows. */
export const TABS = { inspector: 'Inspector', boxes: 'Boxes', order: 'Paint order' } as const;
export type TabId = keyof typeof TABS;

// --8<-- [start:toolbar-layout]
// The schema has no kind for a toolbar layout, so it is a leaf of a kind of Stoat's own: its value is read and
// written whole, as stored, and `hidden` keeps it out of the preferences dialog.
declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { 'toolbar-layout': PrefBase<'toolbar-layout', ToolbarLayout> }
}

const TOOLBAR_LAYOUT = {
  kind: 'toolbar-layout',
  name: 'Toolbar layout',
  description: 'Which dock and row each toolbar sits in, or where it floats.',
  hidden: true,
  // The toolbars start on one row along the top, which wraps where the frame is too narrow for them.
  default: { docks: { top: [['view', 'edit', 'history', 'file']] }, floating: {} } as ToolbarLayout,
} as const satisfies PrefBase<'toolbar-layout', ToolbarLayout>;

/** How this person has arranged the app: preferences like the rest, and never part of a saved file. */
export const SHELL_PREFS = pref.group('Shell', {
  toolbars: TOOLBAR_LAYOUT,
  tab: pref.enum('Open tab', 'inspector', ['inspector', 'boxes', 'order'], { hidden: true }),
});
// --8<-- [end:toolbar-layout]
