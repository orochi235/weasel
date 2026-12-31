import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ActionsProvider } from '@weasel-js/routing/react';
import type { Action } from '@weasel-js/routing';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { ActionButton } from './ActionButton';

afterEach(cleanup);

let recording = false;
const record: Action = {
  id: 'demo.record', label: 'Record',
  invoker: { timing: 'immediate', run: () => {} },
  active: () => recording,
};
const save: Action = { id: 'demo.save', label: 'Save', invoker: { timing: 'immediate', run: () => {} } };

const ui = () => (
  <ActionsProvider>
    <RegisterActions actions={[record, save]} />
    <ActionButton id="demo.record" />
    <ActionButton id="demo.save" />
  </ActionsProvider>
);

it("shows an action's active state as pressed, and none for an action with no such state", () => {
  recording = false;
  const view = render(ui(), { wrapper: withIcons });
  const button = (name: string) => screen.getByRole('button', { name });
  expect(button('Record').getAttribute('aria-pressed')).toBe('false');
  recording = true;
  view.rerender(ui());
  expect(button('Record').getAttribute('aria-pressed')).toBe('true');
  expect(button('Save').hasAttribute('aria-pressed')).toBe(false);
});
