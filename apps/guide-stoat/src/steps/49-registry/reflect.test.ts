import { expect, it } from 'vitest';
import type { Action } from '@weasel-js/routing';
import type { ReflectedEntry } from '@weasel-js/registry';
import { actionRow } from './reflect';

const action = (id: string, label: string) => ({ id, label }) as unknown as Action;
const registrant = (value: Action) => ({ value, source: 'test', rank: 0 }) as unknown as ReflectedEntry<Action>['live'];
/** A registry's entry for `live`, over `under`, bottom first. */
function entry(live: Action, ...under: Action[]): ReflectedEntry<Action> {
  const top = registrant(live);
  return { ...top, key: live.id, live: top, shadowed: under.map(registrant) };
}

it('lists the root registration a canvas action covers', () => {
  const canvasUndo = action('undo', 'Undo (canvas)');
  const rootUndo = action('undo', 'Undo (root)');
  const row = actionRow(canvasUndo, [entry(canvasUndo)], [entry(rootUndo)]);
  expect(row.note).toBe('canvas, over Undo (root)');
});

it('lists the root\'s shadowed registrants, then the canvas\'s own, bottom first', () => {
  const top = action('undo', 'Canvas top');
  const row = actionRow(
    top,
    [entry(top, action('undo', 'Canvas under'))],
    [entry(action('undo', 'Root live'), action('undo', 'Root under'))],
  );
  expect(row.note).toBe('canvas, over Root under, Root live, Canvas under');
});

it('names only the root\'s shadowed registrants for an action live at the root', () => {
  const live = action('copy', 'Copy');
  expect(actionRow(live, [], [entry(live, action('copy', 'Old copy'))]).note).toBe('root, over Old copy');
  expect(actionRow(live, [], [entry(live)]).note).toBe('root');
});
