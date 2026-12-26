import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useEffect, useState } from 'react';
import {
  ActionsProvider, DepRegistryProvider, InputScope, useActionsRegistry, useDepRegistry, useDepSource,
} from '@weasel-js/routing/react';
import { createDispatcher, type Action, type ActionItem, type ActionsRegistry, type DepName } from '@weasel-js/routing';
import { useActionSettings, type ActionSettingsForm } from './useActionSettings';

function ongoingWidth(runs: string[]): Action {
  return {
    id: 'width',
    label: 'Width',
    invoker: {
      timing: 'ongoing',
      start: (ctx) => {
        runs.push(`start ${JSON.stringify(ctx.params)}`);
        return { onEnd: (_c, reason) => { runs.push(reason); } };
      },
    },
    settings: {
      schema: { name: 'Width', children: { width: { kind: 'number', name: 'Width', description: '', default: 1 } } },
      read: () => ({ values: { width: 1 } }),
    },
  };
}

function Form({ action, grab }: { action: Action; grab: (form: ActionSettingsForm | null) => void }) {
  const reg = useActionsRegistry() as ActionsRegistry;
  useEffect(() => {
    const off = reg.register(action);
    reg.setDispatcher(createDispatcher({ getAction: (id) => reg.list().find((a) => a.id === id) }));
    return off;
  }, [reg, action]);
  const item: ActionItem = { key: action.id, action, label: action.label, tags: [] };
  grab(useActionSettings(item));
  return null;
}

describe('useActionSettings', () => {
  it('runs an ongoing action once per change, committed', () => {
    const runs: string[] = [];
    let form: ActionSettingsForm | null = null;
    render(<ActionsProvider><Form action={ongoingWidth(runs)} grab={(f) => { form = f; }} /></ActionsProvider>);
    act(() => form!.onChange('width', 4));
    expect(runs).toEqual(['start {"width":4}', 'commit']);
  });

  it('settles on a read that builds an equal Date each time', () => {
    const dated: Action = {
      id: 'stamp',
      label: 'Stamp',
      invoker: { timing: 'immediate', run: () => {} },
      settings: {
        schema: { name: 'Stamp', children: {} },
        read: () => ({ values: { at: new Date(0) } }),
      },
    };
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let form: ActionSettingsForm | null = null;
    render(
      <ActionsProvider>
        <DepRegistryProvider><Form action={dated} grab={(f) => { form = f; }} /></DepRegistryProvider>
      </ActionsProvider>,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect((form!.values.at as Date).getTime()).toBe(0);
  });

  it('shows a dep the commit that rendered it published', () => {
    const width = 'width' as DepName;
    const action: Action = {
      id: 'width',
      label: 'Width',
      invoker: { timing: 'immediate', run: () => {} },
      requires: [width],
      settings: {
        schema: { name: 'Width', children: {} },
        read: (deps) => ({ values: { width: (deps as Record<string, unknown> | undefined)?.width } }),
      },
    };
    let form: ActionSettingsForm | null = null;
    function Source({ value }: { value: number }) {
      useDepSource(width, () => value as never);
      return null;
    }
    const at = (value: number) => (
      <DepRegistryProvider>
        <ActionsProvider><Form action={action} grab={(f) => { form = f; }} /></ActionsProvider>
        <Source value={value} />
      </DepRegistryProvider>
    );
    const { rerender } = render(at(1));
    expect(form!.values.width).toBe(1);
    rerender(at(2));
    expect(form!.values.width).toBe(2);
  });

  it('reads the active scope it edits, following a dep change there and a switch to another scope', () => {
    const val = 'val' as DepName;
    const ran: unknown[] = [];
    const action: Action = {
      id: 'val',
      label: 'Val',
      invoker: { timing: 'immediate', run: (deps) => { ran.push((deps as Record<string, unknown>).val); } },
      requires: [val],
      settings: {
        schema: { name: 'Val', children: { v: { kind: 'number', name: 'V', description: '', default: 0 } } },
        read: (deps) => ({ values: { v: (deps as Record<string, unknown> | undefined)?.val } }),
      },
    };
    const set: Record<string, (n: number) => void> = {};
    function Canvas({ name, start, active }: { name: string; start: number; active: boolean }) {
      const [value, setValue] = useState(start);
      set[name] = setValue;
      useDepSource(val, () => value as never);
      const registry = useActionsRegistry();
      const deps = useDepRegistry();
      useEffect(() => { if (active) registry?.activate(); }, [active, registry]);
      // A source's owner says when its value changed.
      useEffect(() => { deps.changed?.(); }, [value, deps]);
      return null;
    }
    function Root({ value }: { value: number }) {
      useDepSource(val, () => value as never);
      return null;
    }
    let form: ActionSettingsForm | null = null;
    const at = (active: 'a' | 'b') => (
      <DepRegistryProvider>
        <Root value={0} />
        <ActionsProvider>
          <InputScope><Canvas name="a" start={1} active={active === 'a'} /></InputScope>
          <InputScope><Canvas name="b" start={2} active={active === 'b'} /></InputScope>
          <Form action={action} grab={(f) => { form = f; }} />
        </ActionsProvider>
      </DepRegistryProvider>
    );
    const { rerender } = render(at('b'));
    act(() => {});
    expect(form!.values.v).toBe(2);
    act(() => form!.onChange('v', 5));
    expect(ran).toEqual([2]);
    act(() => set.b!(3));
    expect(form!.values.v).toBe(3);
    rerender(at('a'));
    act(() => {});
    expect(form!.values.v).toBe(1);
    act(() => set.a!(7));
    expect(form!.values.v).toBe(7);
  });
});
