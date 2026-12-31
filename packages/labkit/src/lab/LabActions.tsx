import {
  ActionsProvider,
  ActiveToolContextProvider,
  DepRegistryProvider,
  useActionsRegistry,
  useGestureDispatcher,
  useMenuHost,
  useMenus,
} from '@weasel-js/routing/react';
import type { ActionsRegistry, MenuDef } from '@weasel-js/routing';
import { ContextMenuHost } from '@weasel-js/ui/components/Menu';
import { createContext, type ReactNode, useContext, useLayoutEffect } from 'react';
import { TransportKeysProvider, useLabTransportKeys } from '../clock/useTransportKeys';
import { useLabCommandsOptional } from './LabContext';
import { LabAmbientContext, LabEntriesContext, useLabAmbientHost } from './labAmbient';
import { LabChordsProvider, useLabChordActions } from './labChords';
import { LabContextMenusContext } from './labContextMenus';
import { useOwnsPageKeys } from './labKeyOwner';

const CHANNELS = { contextMenu: false, ingest: false } as const;
const NO_ELEMENT = { current: null };
const NONE: readonly MenuDef[] = [];

/** True under a `<LabActions>`. */
export const LabActionsContext = createContext(false);

/** Whether a lab-wide actions registry is already in scope. */
export function useInLabActions(): boolean {
  return useContext(LabActionsContext);
}

/**
 * The lab's one actions registry, and the dispatcher that hears its keys. It
 * runs only what is registered on the lab's own node, and runs it first; a key
 * bound in a scope below it fires through that scope's own canvas alone.
 */
export function LabActions({
  contextMenus,
  menuHost = true,
  root = null,
  children,
}: {
  contextMenus?: readonly MenuDef[];
  /** The lab's root element. With one, the lab hears a key on its page only while it holds focus, or failing that
   *  the last press; see `labOwnsKeys`. */
  root?: Element | null;
  /** Whether to draw the open context menu here. False for a lab, which draws it inside its themed root with
   *  `<ContextMenuHost>`, so the menu wears the lab's theme. Default true. */
  menuHost?: boolean;
  children: ReactNode;
}) {
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider>
          <LabKeys root={root}>
            <LabContextMenus defs={contextMenus ?? NONE} host={menuHost}>
              <LabActionsContext.Provider value={true}>{children}</LabActionsContext.Provider>
            </LabContextMenus>
          </LabKeys>
        </ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}

/** The lab's key dispatcher, over what `useLabAmbient` installs below it, the chords its trials claim and the
 *  keys its transports answer. */
function LabKeys({ root, children }: { root: Element | null; children: ReactNode }) {
  const actions = useActionsRegistry() as ActionsRegistry;
  const owns = useOwnsPageKeys(root);
  const { entriesById, host } = useLabAmbientHost();
  const chords = useLabChordActions(
    actions,
    useLabCommandsOptional()?.focusedTrialId ?? null,
    root,
  );
  const transports = useLabTransportKeys(actions, root);
  useGestureDispatcher({
    canvasRef: NO_ELEMENT,
    keysOf: root,
    // Another lab on the page holds focus or was pressed last: the key is its own.
    enabled: owns,
    actions,
    entriesById,
    channels: CHANNELS,
    // On the page, so a story's own zoom keys don't also fire over a trial with a camera, and a focused
    // widget's own Mod+Z still beats the trial's; over a trial without, the action is disabled and the keys pass on.
    keyboard: 'page',
    hears: 'own',
  });
  return (
    <LabAmbientContext.Provider value={host}>
      <LabEntriesContext.Provider value={entriesById}>
        <LabChordsProvider value={chords}>
          <TransportKeysProvider value={transports}>{children}</TransportKeysProvider>
        </LabChordsProvider>
      </LabEntriesContext.Provider>
    </LabAmbientContext.Provider>
  );
}

/** Declares the lab's context menus on its root's host and, with `host`, draws whichever one opens. */
function LabContextMenus({
  defs,
  host: drawn,
  children,
}: {
  defs: readonly MenuDef[];
  host: boolean;
  children: ReactNode;
}) {
  useMenus(defs);
  const host = useMenuHost();
  const enabled = defs.length > 0;
  useLayoutEffect(() => {
    if (!enabled) host?.close();
  }, [enabled, host]);
  return (
    <LabContextMenusContext.Provider value={enabled ? host : null}>
      {children}
      {drawn && <ContextMenuHost />}
    </LabContextMenusContext.Provider>
  );
}
