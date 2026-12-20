import type { ReactNode } from 'react';
import { createRoot, type Root, type RootOptions } from 'react-dom/client';
import { IconRegistryProvider } from '@weasel-js/icons/react';
import type { IconTable } from '@weasel-js/icons';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';

/** A React root whose every render draws its icons from the kit's tables, plus `extra` (an app's own): the
 *  workshop's, each story frame's, and a story test's. */
export function createKitRoot(container: Element, extra: readonly IconTable[] = [], options?: RootOptions): Pick<Root, 'render' | 'unmount'> {
  const root = createRoot(container, options);
  const icons = extra.length > 0 ? [...kitIcons, ...extra] : kitIcons;
  return {
    render: (node: ReactNode) => root.render(<IconRegistryProvider icons={icons}>{node}</IconRegistryProvider>),
    unmount: () => root.unmount(),
  };
}
