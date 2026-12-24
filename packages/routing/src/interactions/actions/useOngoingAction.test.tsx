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
        onEnded: () => {},
      };
      log.push(`${name}:begin ${id}`);
      return ctrl;
    },
  } as unknown as ActionsRegistry;
}

function Control({ grab }: { grab: (edit: OngoingAction) => void }): null {
  const edit = useOngoingAction('fill');
  useLayoutEffect(() => { grab(edit); });
  return null;
}

describe('useOngoingAction', () => {
  it('commits an edit open in a registry the control left, and opens the next input in the new one', () => {
    const log: string[] = [];
    const a = fakeRegistry('a', log);
    const b = fakeRegistry('b', log);
    let edit!: OngoingAction;
    const grab = (e: OngoingAction) => { edit = e; };
    const view = render(<ActionsContext.Provider value={a}><Control grab={grab} /></ActionsContext.Provider>);
    act(() => { edit.input({}); });
    view.rerender(<ActionsContext.Provider value={b}><Control grab={grab} /></ActionsContext.Provider>);
    act(() => { edit.input({}); });
    expect(log).toEqual(['a:begin fill', 'a:commit', 'b:begin fill']);
  });

  it('commits an open edit as the control moves to another registry, before any further input', () => {
    const log: string[] = [];
    let edit!: OngoingAction;
    const grab = (e: OngoingAction) => { edit = e; };
    const view = render(<ActionsContext.Provider value={fakeRegistry('a', log)}><Control grab={grab} /></ActionsContext.Provider>);
    act(() => { edit.input({}); });
    view.rerender(<ActionsContext.Provider value={fakeRegistry('b', log)}><Control grab={grab} /></ActionsContext.Provider>);
    edit.cancel();
    expect(log).toEqual(['a:begin fill', 'a:commit']);
  });

  it('says whether an input left an edit open', () => {
    const log: string[] = [];
    const refusing = { begin: () => null } as unknown as ActionsRegistry;
    let edit!: OngoingAction;
    const grab = (e: OngoingAction) => { edit = e; };
    const view = render(<Control grab={grab} />);
    expect(edit.input({})).toBe(false);
    view.rerender(<ActionsContext.Provider value={refusing}><Control grab={grab} /></ActionsContext.Provider>);
    expect(edit.input({})).toBe(false);
    view.rerender(<ActionsContext.Provider value={fakeRegistry('a', log)}><Control grab={grab} /></ActionsContext.Provider>);
    expect(edit.input({})).toBe(true);
    expect(edit.input({})).toBe(true);
  });
});
