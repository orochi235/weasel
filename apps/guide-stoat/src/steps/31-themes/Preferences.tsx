import { useState } from 'react';
import { useCommand } from '@weasel-js/routing/react';
import { usePrefsState } from '@weasel-js/prefs/react';
import { Button } from '@weasel-js/ui/components/Button';
import { PrefsDialog } from '@weasel-js/ui/components/Prefs';
import { icon } from '../../icons.gen';
import type { StoatPrefs } from './prefs';

/** The id of the command that opens the preferences: what the File menu's row and the toolbar's gear name. */
export const PREFS_ID = 'stoat.preferences';

/** Stoat's preferences as a dialog, opened by a command registered as an action. The form is drawn from the schema
 *  the store holds, reads the store's values, and writes each change to it as it is made: there is no OK or Cancel. */
export function Preferences({ prefs }: { prefs: StoatPrefs }) {
  const [open, setOpen] = useState(false);
  // `useCommand` is `defineAction` and `useAction` in one call, for a command that reads no deps.
  useCommand(PREFS_ID, 'Preferences', () => setOpen(true), { icon: icon('ui:settings') });
  // Every prop the form needs from a store, under the form's own prop names.
  const { form } = usePrefsState(prefs);
  // --8<-- [start:reset-button]
  // A reset cannot be undone, so its button is graded. Each component decides what it draws from the hint: a ghost
  // button stays quiet until pointed at, then shows the theme's danger color.
  const reset = <Button variant="ghost" grade="danger" onClick={() => prefs.reset()}>Reset preferences</Button>;
  // --8<-- [end:reset-button]
  return (
    <PrefsDialog
      {...form}
      open={open}
      onOpenChange={setOpen}
      layout="list"
      filterable
      footer={reset}
    />
  );
}
