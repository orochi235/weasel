import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { ActionsContext } from './ActionsProvider';
import type { ActionsRegistry } from './registry';
import type { UiOngoingControl } from '../dispatcher/dispatcherApi';
import { useOngoingAction, type OngoingAction } from './useOngoingAction';

function fakeRegistry(name: string, log: string[]): ActionsRegistry {
  return {
    begin: (id: string) => {
      let active = true;
      const ctrl: UiOngoingControl = {
        gestureId: id,
        get active() { return active; },
        update: () => { log.push(`${name}:update`); },
        end: (reason) => { active = false; log.push(`${name}:${reason}`); },
      };
      log.push(`${name}:begin ${id}`);
      return ctrl;
    },
  } as unknown as ActionsRegistry;
}

describe('useOngoingAction', () => {
  it('commits an edit open in a registry the control left, and opens the next input in the new one', () => {
    const log: string[] = [];
    const a = fakeRegistry('a', log);
    const b = fakeRegistry('b', log);
    let edit!: OngoingAction;
    function Control(): null {
      const e = useOngoingAction('fill');
      useLayoutEffect(() => { edit = e; });
      return null;
    }
    const view = render(<ActionsContext.Provider value={a}><Control /></ActionsContext.Provider>);
    act(() => { edit.input({}); });
    view.rerender(<ActionsContext.Provider value={b}><Control /></ActionsContext.Provider>);
    act(() => { edit.input({}); });
    expect(log).toEqual(['a:begin fill', 'a:commit', 'b:begin fill']);
  });
});
