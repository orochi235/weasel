import { usePrefsState } from '@weasel-js/prefs/react';
import { MenuBar } from '@weasel-js/ui/components/MenuBar';
import { MENU_BAR } from './menus';
import { STOAT_PREFS, type StoatPrefs } from '../22-editing/prefs';

// --8<-- [start:stoat-menu-bar]
/** Stoat's menu bar. An action row needs nothing passed: it finds its action in the registry around the bar. A value
 *  row needs somewhere to read and write, and the bar's are the preferences store, with `over` naming the schema the
 *  View menu's aliases point into. */
export function StoatMenuBar({ prefs }: { prefs: StoatPrefs }) {
  const { values, set } = usePrefsState(prefs);
  return <MenuBar className="stoat-menubar" schema={MENU_BAR} over={STOAT_PREFS} values={values} onChange={set} />;
}
// --8<-- [end:stoat-menu-bar]
