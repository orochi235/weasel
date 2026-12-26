import { icons as coreIcons } from '@weasel-js/core/icons';
import type { IconTable } from '@weasel-js/icons';
import { icons as uiIcons } from '@weasel-js/ui/icons';

/** The glyphs the viewer's controls draw: core's table for the hand, and ui's for the kit's components. Neither
 *  reaches the editing package, as step 47's whole list does through the kit's table. A constant, since the registry
 *  is rebuilt when it is handed a new list. */
export const VIEWER_ICONS: readonly IconTable[] = [coreIcons, uiIcons];
