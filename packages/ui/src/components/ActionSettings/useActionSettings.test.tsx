import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useEffect } from 'react';
import { ActionsProvider, DepRegistryProvider, useActionsRegistry, useDepSource } from '@weasel-js/routing/react';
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
});
