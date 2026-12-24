import { useRef, useState, type ReactNode } from 'react';
import type { CustomKinds, PrefTypes } from '@weasel-js/prefs/edit';
import { ActionButton, Icon, type LeafRenderer } from '@weasel-js/ui';
import type { PrefSchemaEditorPrefs } from '../PrefSchemaEditor/editorPrefs';
import { icon } from '../icons.gen';
import { KindEditor } from './KindEditor';

/**
 * The kind editor as a schema editor opens it: `lead` is the host's bar with Kinds after it, and `editor`, while it is
 * open, the kind editor to draw in the schema editor's place, with Back to the schema in its bar.
 */
export function useKindsAnnex({ bar, kinds, types, renderers, prefs, className }: {
  bar: ReactNode;
  kinds: CustomKinds;
  types: PrefTypes;
  renderers?: Record<string, LeafRenderer>;
  prefs?: PrefSchemaEditorPrefs;
  className?: string;
}): { lead: ReactNode; editor: ReactNode | null } {
  const [open, setOpen] = useState(false);
  const restoreFocus = useRef(false);
  const navigate = (next: boolean) => {
    restoreFocus.current = true;
    setOpen(next);
  };
  const focus = (button: HTMLButtonElement | null) => {
    if (!button || !restoreFocus.current) return;
    restoreFocus.current = false;
    button.focus();
  };
  const back = <ActionButton ref={focus} icon={<Icon name={icon('ui:arrowLeft')} />} label="Back to the schema" onPress={() => navigate(false)} />;
  const toKinds = <ActionButton ref={focus} icon={<Icon name={icon('ui:typeClass')} />} label="Kinds" tooltip="Draw one kind on every surface at once" onPress={() => navigate(true)} />;
  return {
    lead: <>{bar}{toKinds}</>,
    editor: open ? <KindEditor kinds={kinds} types={types} renderers={renderers} prefs={prefs} className={className} bar={<>{bar}{back}</>} /> : null,
  };
}
