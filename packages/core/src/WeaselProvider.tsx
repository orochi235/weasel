import type { ReactNode } from 'react';
import { IconRegistryScope, type IconRegistryProviderProps } from '@weasel-js/icons/react';
import {
  ActionsScope, ActiveToolScope, DepRegistryScope, PointerScope, SelectionScope, ToolsScope,
} from '@weasel-js/routing/react';

/** Props for {@link WeaselProvider}. */
export interface WeaselProviderProps {
  children: ReactNode;
  /**
   * Provide state of its own rather than deferring to what is already in
   * scope. Changing it keeps `children` mounted, and moves what they register
   * and publish to the scope it now provides.
   *
   * Each `<SceneCanvas>` mounts an input scope of its own under the root this
   * provides, so two canvases need no isolation to keep their input apart.
   * Isolated providers own their root actions, deps, active tool, selection,
   * pointer, and tools. The icon registry is inherited unless icon props supply one.
   */
  isolate?: boolean;
  /** Icon tables to register, e.g. `virtual:weasel-icons`'s default export. Mounts a registry of its own rather than joining one in scope. */
  icons?: IconRegistryProviderProps['icons'];
  /** Icon variants a component may load by name. Mounts a registry of its own, like `icons`. */
  iconVariants?: IconRegistryProviderProps['variants'];
}

/**
 * Mounts every kit-wide provider at once — deps, actions, active tool,
 * selection, pointer, and the canvas's tools `useScopedTools` reads — each only
 * if one is not already in scope, or unconditionally under `isolate`.
 * Icon props separately control whether this provider mounts an icon registry.
 *
 * `<SceneCanvas>` does this for itself, so this is for the case where kit
 * state has to be shared by things outside a canvas: a toolbar, a property
 * panel, or two canvases that should agree on the selection. Mount it above
 * any `useTools(...)` call, or the dispatcher sees a stale active tool.
 */
export function WeaselProvider({ children, isolate = false, icons, iconVariants }: WeaselProviderProps) {
  // `isolate` leaves the icon registry alone: icons are the app's, settled when it is built.
  return (
    <IconRegistryScope icons={icons} variants={iconVariants}>
      <DepRegistryScope isolate={isolate}>
        <ActionsScope isolate={isolate}>
          <ActiveToolScope isolate={isolate}>
            <SelectionScope isolate={isolate}>
              <PointerScope isolate={isolate}>
                <ToolsScope isolate={isolate}>{children}</ToolsScope>
              </PointerScope>
            </SelectionScope>
          </ActiveToolScope>
        </ActionsScope>
      </DepRegistryScope>
    </IconRegistryScope>
  );
}
