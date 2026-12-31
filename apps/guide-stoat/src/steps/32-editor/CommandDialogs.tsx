import { useRef, useState } from 'react';
import { BETWEEN_GESTURES } from '@weasel-js/routing';
import { key } from '@weasel-js/gestures';
import { usePublishEditorTools } from '@weasel-js/editor';
import { useScopedTools, useCommand } from '@weasel-js/routing/react';
import { CommandPalette } from '@weasel-js/ui/components/CommandPalette';
import { STOAT_TOOLS } from './tools';

/** The id of the command that opens the palette: what a menu row, a button, or a key names to run it. */
export const PALETTE_ID = 'stoat.commands';

/** The palette's key, Cmd+K on a Mac and Ctrl+K elsewhere, between gestures only. */
const PALETTE_KEY = { spec: { ...key('Mod+K'), phase: BETWEEN_GESTURES }, opts: { id: 'stoat.commands.key' } };
/** The sets the shortcut sheet lists the tools under: Stoat's palette, as one group. */
const SHEET_TOOL_SETS = [STOAT_TOOLS];

/** The command palette, opened by a command registered as an action at the app's root, and the tools the frame's
 *  shortcut sheet lists. The frame runs a root command's key whichever canvas holds the keys, and with none holding
 *  them. */
export function CommandDialogs() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  // Whether the palette is open, written before the state is, so the entry the palette lists for its own opener reads
  // it as disabled on the render that opens it. Options reach the action through the last render's closure, which
  // would still see it closed.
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
  // The frame draws the shortcut sheet and registers the command that opens it. It lists the tools published to it:
  // those of the canvases in scope, grouped as Stoat's palette groups them.
  usePublishEditorTools(useScopedTools(), SHEET_TOOL_SETS);
  // The frame mounts no palette, so this one is still Stoat's.
  return <CommandPalette open={paletteOpen} onOpenChange={setOpen} />;
}
