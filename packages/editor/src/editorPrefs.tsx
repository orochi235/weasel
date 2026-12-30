import { createContext, useContext, type ReactNode } from 'react';
import type { PrefGroup, PrefsLayersOptions, PrefsStore } from '@weasel-js/prefs';
import { usePrefsState, usePrefsStore, type PrefsFormBinding, type UsePrefsStoreOptions } from '@weasel-js/prefs/react';
import { PrefsDialog, type PrefsDialogProps } from '@weasel-js/ui/components/Prefs';

/** What `openPrefsSync` takes besides the schema, for a store of one layer. */
export type EditorPrefsOptions = UsePrefsStoreOptions;

/** An editor's preferences: a store already open, or what `openPrefsSync` needs to open one. A store opened from options
 *  is shared by every shell naming the same `storage`, `prefix`, and `schema`, or the same `layers` and `schema` (all but
 *  `prefix` by identity), and closed once the last of them unmounts or names others. */
export type EditorPrefs<S extends PrefGroup = PrefGroup> = PrefsStore<S> | ({ schema: S } & (EditorPrefsOptions | PrefsLayersOptions));

/** What the preferences dialog takes past the store's own binding: `layout`, `renderers` for the app's own kinds,
 *  `headerExtra`, `showHidden`, and the rest of `PrefsDialog`'s props. `layout` defaults to `'rail'`. */
export type EditorPrefsDialogProps = Partial<
  Omit<PrefsDialogProps, 'open' | 'onOpenChange' | keyof PrefsFormBinding>
>;

interface EditorPrefsValue {
  store: PrefsStore<PrefGroup>;
  open(): void;
}

export const EditorPrefsContext = createContext<EditorPrefsValue | null>(null);

const isStore = <S extends PrefGroup>(prefs: EditorPrefs<S>): prefs is PrefsStore<S> => 'subscribe' in prefs;

/** `children` given `prefs` as a store: itself, null for none, or the one its options open, held while this is
 *  mounted. Switching `prefs` between options and a store or none remounts what `children` renders. */
export function WithPrefsStore({ prefs, children }: {
  prefs: EditorPrefs | undefined;
  children: (store: PrefsStore<PrefGroup> | null) => ReactNode;
}) {
  if (prefs && !isStore(prefs)) return <OpenedPrefs options={prefs}>{children}</OpenedPrefs>;
  return <>{children(prefs ?? null)}</>;
}

function OpenedPrefs({ options, children }: {
  options: { schema: PrefGroup } & (EditorPrefsOptions | PrefsLayersOptions);
  children: (store: PrefsStore<PrefGroup>) => ReactNode;
}) {
  return <>{children(usePrefsStore(options.schema, options))}</>;
}

/** The preferences store of the `<EditorShell>` above, or null outside one or when it was given none. `S` is the
 *  schema the caller knows the store holds. */
export function useEditorPrefs<S extends PrefGroup = PrefGroup>(): PrefsStore<S> | null {
  return (useContext(EditorPrefsContext)?.store ?? null) as PrefsStore<S> | null;
}

const NOTHING = (): void => {};

/** Opens the `<EditorShell>`'s preferences dialog. Does nothing outside one, or when it was given no prefs. */
export function useOpenPrefs(): () => void {
  return useContext(EditorPrefsContext)?.open ?? NOTHING;
}

/** `PrefsDialog` bound to `store`: each change is written at once, turning a leaf's Auto on resets it, and a
 *  scoped leaf splits into its members. */
export function EditorPrefsDialog({ store, open, onOpenChange, dialog }: {
  store: PrefsStore<PrefGroup>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dialog?: EditorPrefsDialogProps;
}) {
  const { form } = usePrefsState(store);
  return <PrefsDialog layout="rail" {...dialog} {...form} open={open} onOpenChange={onOpenChange} />;
}
