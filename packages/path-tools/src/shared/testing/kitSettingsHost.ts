import { createElement, useLayoutEffect, useState, type ReactNode } from 'react';
import { act } from '@testing-library/react';
import { KitSettingsProvider, type KitSettingsOverrides } from '@weasel-js/react';

type Change = (next: KitSettingsOverrides) => void;

function SettingsHost({ initial, expose, children }: {
  initial: KitSettingsOverrides; expose: (change: Change) => void; children?: ReactNode;
}) {
  const [value, setValue] = useState(initial);
  useLayoutEffect(() => { expose(setValue); }, [expose]);
  return createElement(KitSettingsProvider, { value }, children);
}

/** A `renderHook` wrapper providing `initial`, and `set`, which changes it. The provider holds the settings itself, so
 *  a change renders it and what reads it, never the hook's own host. */
export function kitSettingsHost(initial: KitSettingsOverrides) {
  let change: Change | undefined;
  const expose = (to: Change): void => { change = to; };
  return {
    wrapper: ({ children }: { children: ReactNode }) => createElement(SettingsHost, { initial, expose }, children),
    set(next: KitSettingsOverrides): void {
      const apply = change;
      if (!apply) throw new Error('kitSettingsHost: nothing is mounted in it');
      act(() => { apply(next); });
    },
  };
}
