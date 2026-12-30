import '@weasel-js/theme/tokens.css';
import { act, cleanup, screen } from '@testing-library/react';
import { userEvent } from 'vitest/browser';
import { afterEach, expect, test } from 'vitest';
import { drawForm, layeredOf, number, root } from './scoped.fixture';

// Where the browser's own blur and Tab leave focus once a lock arrives on the row that has it, which jsdom only imitates.

const outside: HTMLElement[] = [];
afterEach(() => {
  cleanup();
  for (const el of outside.splice(0)) el.remove();
});

const PATHS = ['first', 'mid', 'last', 'end'];
const SCHEMA = root({ first: number('First'), mid: number('Mid'), last: number('Last'), end: number('End') });
const spin = (name: string) => screen.getByRole('spinbutton', { name });
const press = { Tab: '{Tab}', 'Shift+Tab': '{Shift>}{Tab}{/Shift}' };

/** A form, whose notes name nothing to go to, with focus in `focused` as `paths` are locked, between two buttons unless it is `alone` on the page. */
function lock(focused: string, paths: readonly string[], alone = false) {
  const store = layeredOf(SCHEMA);
  const { form } = drawForm(store, { layer: 'user', scoped: false, fixed: true });
  const [before, after] = [document.createElement('button'), document.createElement('button')];
  if (!alone) {
    document.body.prepend(before);
    document.body.append(after);
    outside.push(before, after);
  }
  act(() => spin(focused).focus());
  act(() => store.lock([...paths], { layer: 'project' }));
  expect(document.activeElement).toBe(form());
  return { form: form(), before, after };
}

test.each([['Tab', 'End'], ['Shift+Tab', 'Mid']] as const)('%s goes on from a row locked with focus in it', async (key, to) => {
  lock('Last', ['last']);
  await userEvent.keyboard(press[key]);
  expect(document.activeElement).toBe(spin(to));
});

test.each([['the first row', ['first']], ['the first of rows all locked', PATHS]] as const)('Shift+Tab leaves the form from %s', async (_, paths) => {
  const { before } = lock('First', paths);
  await userEvent.keyboard(press['Shift+Tab']);
  expect(document.activeElement).toBe(before);
});

test.each([['the last row', ['end']], ['the last of rows all locked', PATHS]] as const)('Tab leaves the form from %s', async (_, paths) => {
  const { after } = lock('End', paths);
  await userEvent.keyboard(press.Tab);
  expect(document.activeElement).toBe(after);
});

test.each([['Tab', 'End'], ['Shift+Tab', 'First']] as const)('%s past the end of a form with nothing else on its page does not enter it again', async (key, focused) => {
  const { form } = lock(focused, PATHS, true);
  await userEvent.keyboard(press[key]);
  expect(form.contains(document.activeElement)).toBe(false);
});
