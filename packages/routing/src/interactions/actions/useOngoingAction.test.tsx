import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { ActionsContext } from './ActionsProvider';
import type { ActionsRegistry } from './registry';
import type { UiOngoingControl } from '../dispatcher/contract/dispatcherApi';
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

function Control({ grab, onEnded }: { grab: (edit: OngoingAction) => void; onEnded?: () => void }): null {
  const edit = useOngoingAction('fill', { onEnded });
  useLayoutEffect(() => { grab(edit); });
  return null;
}

describe('useOngoingAction', () => {
  it('opens an edit through input with no params', () => {
    const log: string[] = [];
    const registry = fakeRegistry('control', log);
    let edit!: OngoingAction;
    render(<ActionsContext.Provider value={registry}><Control grab={(value) => { edit = value; }} /></ActionsContext.Provider>);
    edit.commit();
    expect(log).toEqual([]);
    expect(edit.input()).toBe(true);
    edit.commit();
    expect(log).toEqual(['control:begin fill', 'control:commit']);
  });

  it('keeps a newer control when a reentrant begin supersedes the outer begin', () => {
    const log: string[] = [];
    const live = fakeRegistry('inner', log);
    let edit!: OngoingAction;
    const begin = vi.fn<ActionsRegistry['begin']>();
    begin.mockImplementationOnce(() => { edit.input({}); return null; })
      .mockImplementationOnce(live.begin);
    const registry = { begin } as unknown as ActionsRegistry;
    render(<ActionsContext.Provider value={registry}><Control grab={(value) => { edit = value; }} /></ActionsContext.Provider>);
    expect(edit.input({})).toBe(true);
    edit.cancel();
    expect(log).toEqual(['inner:begin fill', 'inner:cancel']);
  });

  it('does not commit the edit opened when a final update cancels the old edit', async () => {
    const log: string[] = [];
    const live = fakeRegistry('inner', log);
    let edit!: OngoingAction;
    let active = true;
    let ended: (() => void) | undefined;
    const ctrl: UiOngoingControl = {
      gestureId: 'fill',
      get active() { return active; },
      update: () => { active = false; ended?.(); },
      end: () => {},
      onEnded: (fn) => { ended = fn; },
    };
    const begin = vi.fn<ActionsRegistry['begin']>();
    begin.mockReturnValueOnce(ctrl).mockImplementationOnce(live.begin);
    const registry = { begin } as unknown as ActionsRegistry;
    const view = render(<ActionsContext.Provider value={registry}><Control grab={(value) => { edit = value; }} onEnded={() => { edit.input({}); }} /></ActionsContext.Provider>);
    expect(edit.input({})).toBe(true);
    edit.commit({});
    expect(log).toEqual(['inner:begin fill']);
    view.unmount();
    await Promise.resolve();
    expect(log).toEqual(['inner:begin fill', 'inner:commit']);
  });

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
