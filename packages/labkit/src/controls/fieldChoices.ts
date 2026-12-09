import type { PrefGroup, PrefSection } from '@weasel-js/prefs';
import { type PrefFieldChoice, prefFieldChoices } from '@weasel-js/ui/components/Prefs';
import { createContext, createElement, type ReactNode, useContext, useMemo } from 'react';

/** The fields of the config a panel draws, which a `field` leaf names one of. */
export const FieldChoicesContext = createContext<readonly PrefFieldChoice[]>([]);

/** `schema`'s fields as choices, by config path: a group's key is part of the path. */
export function useFieldChoicesOf(schema: PrefGroup | PrefSection): readonly PrefFieldChoice[] {
  return useMemo(() => prefFieldChoices(schema), [schema]);
}

/** The fields a `field` leaf in this panel may name. */
export function useFieldChoices(): readonly PrefFieldChoice[] {
  return useContext(FieldChoicesContext);
}

/** `children` offering `schema`'s fields to a `field` leaf: the schema an alias row's leaf is drawn from. */
export function FieldChoicesFrom({
  schema,
  children,
}: {
  schema: PrefGroup | PrefSection;
  children: ReactNode;
}) {
  return createElement(
    FieldChoicesContext.Provider,
    { value: useFieldChoicesOf(schema) },
    children,
  );
}
