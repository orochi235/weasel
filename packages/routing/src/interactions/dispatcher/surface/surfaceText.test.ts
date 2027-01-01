import { afterEach, describe, expect, it, vi } from 'vitest';
import { beginSurfaceReplay } from './surfaceReplay';
import {
  observeSurfaceText, registerSurfaceTextEditor, surfaceTextEditor, type SurfaceTextContent, type SurfaceTextEditor,
} from './surfaceText';

const held = (text: string): SurfaceTextContent => ({ runs: [{ text }], selection: { start: 0, end: 0 } });
const cleanups: (() => void)[] = [];
afterEach(() => { for (const c of cleanups.splice(0)) c(); });

/** An editor over `surface`, with `open` open. */
function editorOn(surface: Element, open: string | null) {
  const state = { open: open === null ? null : { node: open, session: {} } };
  const editor = {
    serves: (s: Element) => s === surface,
    open: () => state.open,
    read: vi.fn(() => (state.open ? held('hi') : null)),
    write: () => true,
    start: () => {},
    end: vi.fn(),
  } satisfies SurfaceTextEditor;
  const handle = registerSurfaceTextEditor(editor);
  cleanups.push(handle.dispose);
  return { editor, handle, state };
}

describe('surface text editors', () => {
  it('tells an observer of its own surface what an edit holds and how it ended, and of no other', () => {
    const [a, b] = [document.createElement('div'), document.createElement('div')];
    const onA = vi.fn();
    const onB = vi.fn();
    cleanups.push(observeSurfaceText(() => a, onA), observeSurfaceText(() => b, onB));
    const { handle } = editorOn(a, 'n');
    handle.changed();
    handle.ended('n', 'cancel');
    expect(onA.mock.calls).toEqual([[{ node: 'n', content: held('hi') }], [{ node: 'n', end: 'cancel' }]]);
    expect(onB).not.toHaveBeenCalled();
  });

  it('reads an edit only while something observes it', () => {
    const a = document.createElement('div');
    const { editor, handle } = editorOn(a, 'n');
    handle.changed();
    expect(editor.read).not.toHaveBeenCalled();
    const stop = observeSurfaceText(() => a, () => {});
    handle.changed();
    stop();
    handle.changed();
    expect(editor.read).toHaveBeenCalledOnce();
  });

  it('answers the editor with an edit open over one registered before it', () => {
    const a = document.createElement('div');
    const first = editorOn(a, null);
    const second = editorOn(a, null);
    expect(surfaceTextEditor(a)).toBe(first.editor);
    second.state.open = { node: 'n', session: {} };
    expect(surfaceTextEditor(a)).toBe(second.editor);
    expect(surfaceTextEditor(document.createElement('div'))).toBeNull();
  });

  it('commits the edit open over a surface as a replay begins there', () => {
    const a = document.createElement('div');
    const { editor } = editorOn(a, 'n');
    beginSurfaceReplay(a)();
    expect(editor.end).toHaveBeenCalledExactlyOnceWith('commit');
  });
});
