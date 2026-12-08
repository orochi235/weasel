import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { useEffect } from 'react';
import { ActionsProvider, useActionsRegistry } from '@weasel-js/routing/react';
import { createDispatcher, type Action, type ActionItem, type ActionsRegistry } from '@weasel-js/routing';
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
});
