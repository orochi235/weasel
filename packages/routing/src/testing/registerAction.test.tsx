import { expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { ActionsProvider, useActionsRegistry } from '../interactions/actions/ActionsProvider';
import type { Action } from '../interactions/actions/action';
import type { ActionsRegistry } from '../interactions/actions/registry';
import { RegisterActions } from './registerAction';

it('releases removed registrations when several actions share an id', () => {
  const base: Action = { id: 'same', label: 'Base', invoker: { timing: 'immediate', run: () => {} } };
  const override = { ...base, label: 'Override' };
  const other = { ...base, id: 'other' };
  let registry: ActionsRegistry;
  function Read() { registry = useActionsRegistry()!; return null; }
  const app = (actions: Action[]) => (
    <ActionsProvider><Read /><RegisterActions actions={actions} /></ActionsProvider>
  );
  const { rerender } = render(app([other, base, override]));
  expect(registry!.list()).toEqual(expect.arrayContaining([override]));
  rerender(app([override]));
  expect(registry!.list()).toEqual([override]);
  rerender(app([]));
  expect(registry!.list()).toEqual([]);
});
