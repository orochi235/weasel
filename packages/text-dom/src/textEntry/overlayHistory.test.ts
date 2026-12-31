import { describe, expect, it } from 'vitest';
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

it('gives back Redo after a composition canceled back to the text it opened on', () => {
  const at = (n: number) => ({ start: n, end: n });
  const a: OverlayState = { runs: [{ text: 'a' }], selection: at(1), style: null };
  const ab: OverlayState = { runs: [{ text: 'ab' }], selection: at(2), style: null };
  let state: OverlayState = a;
  const history = overlayHistory({ read: () => state, write: (s) => { state = s; } });
  history.before(changeKind('insertText'));
  state = ab;
  history.after();
  history.undo();
  history.startCompose();
  for (const shown of ['aか', 'a']) {
    history.before(changeKind('insertCompositionText'));
    state = { runs: [{ text: shown }], selection: at(shown.length), style: null };
    history.after();
  }
  history.endCompose();
  history.redo();
  expect(state).toEqual(ab);
  history.undo();
  history.undo();
  expect(state.runs).toEqual([{ text: 'a' }]);
});

it('clears Redo for a composition that commits text', () => {
  const at = (n: number) => ({ start: n, end: n });
  let state: OverlayState = { runs: [{ text: 'a' }], selection: at(1), style: null };
  const history = overlayHistory({ read: () => state, write: (s) => { state = s; } });
  history.before(changeKind('insertText'));
  state = { runs: [{ text: 'ab' }], selection: at(2), style: null };
  history.after();
  history.undo();
  history.startCompose();
  history.before(changeKind('insertCompositionText'));
  state = { runs: [{ text: 'aか' }], selection: at(2), style: null };
  history.after();
  history.endCompose();
  history.redo();
  expect(state.runs).toEqual([{ text: 'aか' }]);
});

it('redoes to the text an undo began on, though the browser had made its own undo first', () => {
  const at = { start: 1, end: 1 };
  const a: OverlayState = { runs: [{ text: 'a' }], selection: at, style: null };
  const ab: OverlayState = { runs: [{ text: 'ab' }], selection: at, style: null };
  let state: OverlayState = a;
  const history = overlayHistory({ read: () => state, write: (s) => { state = s; } });
  history.before('other');
  state = ab;
  history.after();
  history.before('history');
  state = { runs: [{ text: 'browser' }], selection: at, style: null };
  history.undo();
  expect(state).toEqual(a);
  history.redo();
  expect(state).toEqual(ab);
});

describe('a composition at the undo depth', () => {
  const at = (n: number) => ({ start: n, end: n });
  const filled = () => {
    let state: OverlayState = { runs: [{ text: '' }], selection: at(0), style: null };
    const history = overlayHistory({ read: () => state, write: (s) => { state = s; } });
    for (let i = 0; i < 200; i++) {
      history.before('other');
      state = { runs: [{ text: 'x'.repeat(i + 1) }], selection: at(i + 1), style: null };
      history.after();
    }
    return { history, set: (s: OverlayState) => { state = s; }, get: () => state };
  };
  const undoAll = (h: ReturnType<typeof filled>) => {
    let steps = 0;
    for (let last = h.get(); ; last = h.get()) {
      h.history.undo();
      if (h.get() === last) return steps;
      steps++;
    }
  };

  it('keeps all 200 steps when the composition is canceled, though it made more than one', () => {
    const h = filled();
    const opened = h.get();
    h.history.startCompose();
    h.history.before(changeKind('insertCompositionText'));
    h.set({ runs: [{ text: `${opened.runs[0]!.text}か` }], selection: at(201), style: null });
    h.history.after();
    h.history.before(changeKind('deleteCompositionText'));
    h.set({ runs: [{ text: `${opened.runs[0]!.text}` }], selection: at(200), style: null });
    h.history.after();
    h.history.endCompose();
    expect(undoAll(h)).toBe(200);
    expect(h.get().runs).toEqual([{ text: '' }]);
  });

  it('still evicts the oldest step for a composition that commits', () => {
    const h = filled();
    h.history.startCompose();
    h.history.before(changeKind('insertCompositionText'));
    h.set({ runs: [{ text: `${'x'.repeat(200)}か` }], selection: at(201), style: null });
    h.history.after();
    h.history.endCompose();
    expect(undoAll(h)).toBe(200);
    expect(h.get().runs).toEqual([{ text: 'x' }]);
  });
});
