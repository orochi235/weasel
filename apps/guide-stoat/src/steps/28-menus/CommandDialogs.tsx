import { useRef, useState } from 'react';
import { BETWEEN_GESTURES } from '@weasel-js/routing';
import { key } from '@weasel-js/gestures';
import { useScopedTools, useCommand } from '@weasel-js/routing/react';
import { CommandPalette } from '@weasel-js/ui/components/CommandPalette';
import { ShortcutSheet, useShortcutSheetCommand } from '@weasel-js/ui/components/ShortcutSheet';
import { STOAT_TOOLS } from '../21-surfaces/tools';

/** The id of the command that opens the palette: what a menu row, a button, or a key names to run it. */
export const PALETTE_ID = 'stoat.commands';

/** The palette's key, Cmd+K on a Mac and Ctrl+K elsewhere, between gestures only. */
const PALETTE_KEY = { spec: { ...key('Mod+K'), phase: BETWEEN_GESTURES }, opts: { id: 'stoat.commands.key' } };
/** The sets the shortcut sheet lists the tools under: Stoat's palette, as one group. */
const SHEET_TOOL_SETS = [STOAT_TOOLS];

/** The two dialogs that list actions, the command palette and the shortcut sheet, each opened by a command
 *  registered as an action, so that a row, a button, and a key can all name it. */
export function CommandDialogs() {
  // --8<-- [start:palette-and-sheet]
  const [paletteOpen, setPaletteOpen] = useState(false);
  // Whether the palette is open, written before the state is, so the palette lists its own opener as disabled on the
  // render that opens it: options reach the action through the last render's closure, which still sees it closed.
  const openRef = useRef(false);
  const setOpen = (open: boolean) => {
    openRef.current = open;
    setPaletteOpen(open);
  };
  // `useCommand` is `defineAction` and `useAction` in one call, for a command that reads no deps.
  useCommand(PALETTE_ID, 'Commands', () => setOpen(true), {
    keys: PALETTE_KEY,
    enabled: () => (openRef.current ? 'The command palette is already open' : true),
  });
  // The kit's own command for its sheet: `shortcuts.show`, on Shift+/.
  const [sheetOpen, setSheetOpen] = useState(false);
  useShortcutSheetCommand(() => setSheetOpen(true));
  // The tools of the canvases in scope, which the sheet lists by name beside the actions' keys.
  const tools = useScopedTools();
  return (
    <>
      <CommandPalette open={paletteOpen} onOpenChange={setOpen} />
      <ShortcutSheet open={sheetOpen} onOpenChange={setSheetOpen} tools={tools} toolSets={SHEET_TOOL_SETS} />
    </>
    // --8<-- [end:palette-and-sheet]
  );
}
