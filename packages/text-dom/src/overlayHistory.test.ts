import { expect, it } from 'vitest';
import { changeKind, overlayHistory, type OverlayState } from './overlayHistory';

it('records no step for a change that leaves the runs as they were, whatever order their keys are in', () => {
  const selection = { start: 1, end: 1 };
  let state: OverlayState = { runs: [{ text: 'a', bold: true, italic: true }], selection, style: null };
  const written: OverlayState[] = [];
  const history = overlayHistory({ read: () => state, write: (s) => written.push(s) });
  history.before('other');
  state = { runs: [{ italic: true, bold: true, text: 'a' }], selection, style: null };
  history.after();
  history.undo();
  expect(written).toEqual([]);
});

it('refuses an undo it could not redo, when the present cannot be read', () => {
  const selection = { start: 1, end: 1 };
  const a: OverlayState = { runs: [{ text: 'a' }], selection, style: null };
  const ab: OverlayState = { runs: [{ text: 'ab' }], selection, style: null };
  let state: OverlayState | null = a;
  const written: OverlayState[] = [];
  const history = overlayHistory({ read: () => state, write: (s) => { written.push(s); state = s; } });
  history.before('other');
  state = ab;
  history.after();
  state = null;
  history.undo();
  expect(written).toEqual([]);
  state = ab;
  history.undo();
  history.redo();
  expect(written).toEqual([a, ab]);
});

it("undoes a drag's deletion and its drop in one step, wherever the drop lands", () => {
  const sel = (at: number) => ({ start: at, end: at });
  let state: OverlayState = { runs: [{ text: 'ab cd' }], selection: { start: 0, end: 2 }, style: null };
  const written: OverlayState[] = [];
  const history = overlayHistory({ read: () => state, write: (s) => { written.push(s); state = s; } });
  const start = state;
  history.before(changeKind('deleteByDrag'));
  state = { runs: [{ text: ' cd' }], selection: sel(0), style: null };
  history.after();
  history.moved(sel(3));
  history.before(changeKind('insertFromDrop'));
  state = { runs: [{ text: ' cdab' }], selection: sel(5), style: null };
  history.after();
  history.undo();
  expect(written).toEqual([start]);
});

it('keeps a drop with no drag before it a step of its own', () => {
  let state: OverlayState = { runs: [{ text: 'a' }], selection: { start: 1, end: 1 }, style: null };
  const history = overlayHistory({ read: () => state, write: (s) => { state = s; } });
  history.before(changeKind('insertText'));
  state = { runs: [{ text: 'ab' }], selection: { start: 2, end: 2 }, style: null };
  history.after();
  history.before(changeKind('insertFromDrop'));
  state = { runs: [{ text: 'abX' }], selection: { start: 3, end: 3 }, style: null };
  history.after();
  history.undo();
  expect(state.runs).toEqual([{ text: 'ab' }]);
});
