import { useCallback, useContext, useEffect, useMemo } from 'react';
import { ActionsProvider, ActiveToolContextProvider, DepRegistryProvider, useActionsRegistry, useGestureDispatcher } from '@weasel-js/routing/react';
import { DEFAULT_ALLOWED_CAPABILITIES, buildRuleCtx, type Action, type ActionsRegistry, type Tool } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import { accessLetter } from '@weasel-js/menu';
import { MenuBarHandleContext, type MenuAccessChord, type MenuBarHandle } from './menuBarHandle';
import { barNearestFocus, joinBars } from './menuBarNearest';

/** A title the key layer can open: its key and its declared access letter. */
export interface AccessTitle {
  key: string;
  access: string;
}

const INITIAL = [{ channel: '*', phase: 'initial' }] as const;
const NO_TOOLS: ReadonlyMap<string, Tool> = new Map();
const CHANNELS = { contextMenu: false, ingest: false } as const;
const NO_ELEMENT = { current: null };
const NO_MODIFIERS = { alt: false, ctrl: false, meta: false, shift: false };
const NO_ACTION = { kind: null, id: null };

/**
 * `menu.open`'s bindings: one per declared letter, matched by the letter a press types. A chord that types no Latin
 * letter, as macOS Option does, falls back to the letter its key bears (`matchKeyEvent`); naming a `code` here would
 * match that key whatever it types, so on AZERTY or Dvorak it would open a title other than the one underlined.
 * A schema never declares one letter twice (`menuBarTitles` throws).
 */
export function openBindings(titles: readonly AccessTitle[], chord: MenuAccessChord): Action['defaultBinding'] {
  const seen = new Set<string>();
  return titles.flatMap(({ key, access }) => {
    const letter = accessLetter(access);
    if (!letter) return [];
    if (seen.has(letter)) return [];
    seen.add(letter);
    return [{
      spec: { kind: 'key' as const, key: letter, mods: { ...chord }, phase: [...INITIAL] },
      opts: { id: `menu.open.${letter}`, params: { menu: key } },
    }];
  });
}

/**
 * The menu bar's keys: F10 focuses it, and, while focus is on a title, its chord with a title's access letter opens
 * that title's menu. They run on a dispatcher of their own in a registry of their own, listening ahead of every
 * other, so an app binding on the same keys does not fire as well and none of the app's bindings is heard twice.
 * Outside the bar the chord passes on, to the app and then to the browser.
 */
export function MenuBarKeys({ titles, disabled, chord }: {
  titles: readonly { key: string; access?: string }[];
  disabled: ReadonlySet<string>;
  chord: MenuAccessChord;
}) {
  const bar = useContext(MenuBarHandleContext);
  // A disabled title's letter is left unbound, so the keys reach whatever else holds them.
  const open = titles.filter((t): t is AccessTitle => t.access !== undefined && !disabled.has(t.key));
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider>
          {bar && <KeyLayer titles={open} chord={chord} bar={bar} focusable={titles.length > 0} />}
        </ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}

function KeyLayer({ titles, chord, bar, focusable }: {
  titles: readonly AccessTitle[];
  chord: MenuAccessChord;
  bar: MenuBarHandle;
  focusable: boolean;
}) {
  useMenuBarKeys(titles, chord, bar, focusable);
  return null;
}

/**
 * Registers `menu.bar` and `menu.open` in the registry in scope, and listens for their keys. `menu.bar` is left out
 * while the bar has no title to focus (`focusable` false), so F10 passes on. With several bars mounted, whichever
 * hears F10 first focuses the one nearest focus (`barNearestFocus`).
 */
export function useMenuBarKeys(titles: readonly AccessTitle[], chord: MenuAccessChord, bar: MenuBarHandle, focusable: boolean): void {
  const registry = useActionsRegistry() as ActionsRegistry;
  const barNow = useLatest(bar);
  const shape = JSON.stringify([titles.map((t) => [t.key, t.access]), chord, focusable]);

  const actions = useMemo((): Action[] => {
    const [pairs, mods, withBar] = JSON.parse(shape) as [[string, string][], MenuAccessChord, boolean];
    const focusBar: Action[] = withBar ? [{
      id: 'menu.bar',
      label: 'Focus Menu Bar',
      defaultBinding: [{ spec: { kind: 'key', key: 'F10', phase: [...INITIAL] }, opts: { id: 'menu.bar.key', inFields: true } }],
      invoker: { timing: 'immediate', run: () => { barNearestFocus(barNow.current).focus(); } },
    }] : [];
    return [
      ...focusBar,
      {
        id: 'menu.open',
        label: 'Open Menu',
        scope: 'hotkey',
        // `focused` reads `hasFocus` below: the bar's own focus, not a canvas's.
        eligible: { focused: true },
        defaultBinding: openBindings(pairs.map(([key, access]) => ({ key, access })), mods),
        invoker: {
          timing: 'immediate',
          run: (_deps, params) => {
            if (typeof params?.menu === 'string') barNow.current.open(params.menu);
          },
        },
      },
    ];
  }, [shape, barNow]);

  useEffect(() => (focusable ? joinBars(bar) : undefined), [bar, focusable]);

  useEffect(() => {
    const releases = actions.map((a) => registry.register(a));
    return () => { for (const release of releases) release(); };
  }, [registry, actions]);

  const getRuleCtx = useCallback(() => buildRuleCtx({
    focused: barNow.current.hasFocus(),
    selection: [],
    multiActive: false,
    modifiers: NO_MODIFIERS,
    action: NO_ACTION,
    hover: null,
    mode: 'normal',
    allowedCapabilities: DEFAULT_ALLOWED_CAPABILITIES,
  }), [barNow]);

  useGestureDispatcher({
    canvasRef: NO_ELEMENT,
    actions: registry,
    entriesById: NO_TOOLS,
    channels: CHANNELS,
    keyboard: 'first',
    getRuleCtx,
  });
}
