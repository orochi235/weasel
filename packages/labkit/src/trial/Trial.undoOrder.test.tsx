/**
 * A trial that both annotates and records its settings has two undo
 * histories; its Undo takes back whichever change was made last.
 */
import { act, fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { useAnnotations } from '../annotations/controls/AnnotationsContext';
import type { AnnotationsApi } from '../annotations/types';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from '../lab/Lab';
import { trialUndoBindings } from './trialUndo';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

let api: AnnotationsApi | null = null;

function Pane() {
  api = useAnnotations();
  return null;
}

const instrument = defineInstrument({
  name: 'Both',
  config: f.schema({ grid: f.boolean(true).label('Show grid') }),
  initialState: () => ({}),
  render: () => <Pane />,
  annotations: {
    targets: () => [{ id: 'pane', ref: { current: null }, content: { width: 200, height: 100 } }],
  },
});

const MARK = {
  target: 'pane',
  kind: 'rect' as const,
  frac: { x: 0.2, y: 0.3, width: 0.1, height: 0.1 },
};

const mount = () =>
  renderSettled(<Lab instruments={[instrument]} />, {
    wrapper: withIcons,
  });
const grid = () => screen.getByRole('checkbox', { name: 'Show grid' });
const marked = () => api?.query().length ?? 0;
const addMark = () =>
  act(() => {
    api?.add(MARK);
  });
const flip = () => fireEvent.click(grid());
const press = (name: 'Undo' | 'Redo') => fireEvent.click(screen.getByRole('button', { name }));

describe("a trial's Undo over marks and settings", () => {
  it('takes back a setting changed after a mark first, and redoes the mark first', async () => {
    await mount();
    addMark();
    flip();
    press('Undo');
    expect(grid()).toBeChecked();
    expect(marked()).toBe(1);
    press('Undo');
    expect(marked()).toBe(0);
    press('Redo');
    expect(marked()).toBe(1);
    expect(grid()).toBeChecked();
    press('Redo');
    expect(grid()).not.toBeChecked();
  });

  it('takes back a mark made after a setting change first, and redoes the setting first', async () => {
    await mount();
    flip();
    addMark();
    press('Undo');
    expect(marked()).toBe(0);
    expect(grid()).not.toBeChecked();
    press('Undo');
    expect(grid()).toBeChecked();
    press('Redo');
    expect(grid()).not.toBeChecked();
    expect(marked()).toBe(0);
    press('Redo');
    expect(marked()).toBe(1);
  });
});

describe("a trial's mark between two writes to one setting", () => {
  it('ends the gesture, so the second write is a step of its own', async () => {
    await mount();
    flip();
    addMark();
    flip();
    press('Undo');
    expect(grid()).not.toBeChecked();
    expect(marked()).toBe(1);
  });
});

describe("a new change on one of a trial's histories", () => {
  const redo = () => screen.getByRole('button', { name: 'Redo' });

  it('drops what the marks could redo when a setting changes', async () => {
    await mount();
    addMark();
    press('Undo');
    expect(marked()).toBe(0);
    flip();
    expect(redo()).toBeDisabled();
    press('Redo');
    expect(marked()).toBe(0);
    // Taking the setting back leaves nothing of the mark to redo either.
    press('Undo');
    expect(grid()).toBeChecked();
    press('Redo');
    expect(grid()).not.toBeChecked();
    expect(marked()).toBe(0);
  });

  it('drops the setting change it could redo when a mark is made', async () => {
    await mount();
    flip();
    press('Undo');
    expect(grid()).toBeChecked();
    addMark();
    expect(redo()).toBeDisabled();
    press('Redo');
    expect(grid()).toBeChecked();
    expect(marked()).toBe(1);
  });
});

const sized = defineInstrument({
  name: 'Sized',
  config: f.schema({ cell: f.number(20).range(5, 80).step(5) }),
  initialState: () => ({}),
  render: (ctx) => (
    <>
      <Pane />
      <output aria-label="cell">{ctx.config.cell}</output>
      <button type="button" onClick={() => ctx.setConfig('cell', ctx.config.cell + 5)}>
        wider
      </button>
    </>
  ),
  annotations: {
    targets: () => [{ id: 'pane', ref: { current: null }, content: { width: 200, height: 100 } }],
  },
});

describe('a run of writes to one setting', () => {
  it('ends at a mark made between two of them', async () => {
    await renderSettled(<Lab instruments={[sized]} />, {
      wrapper: withIcons,
    });
    const cell = () => screen.getByLabelText('cell').textContent;
    const wider = () => fireEvent.click(screen.getByRole('button', { name: 'wider' }));
    wider();
    addMark();
    wider();
    expect(cell()).toBe('30');
    press('Undo');
    expect(cell()).toBe('25');
    expect(marked()).toBe(1);
    press('Undo');
    expect(marked()).toBe(0);
    press('Undo');
    expect(cell()).toBe('20');
  });
});

describe('trialUndoBindings', () => {
  it('steps marks first over an instrument history that cannot say when it recorded', () => {
    const marks = {
      moves: { undo: true, redo: false },
      store: {
        canUndo: () => true,
        canRedo: () => false,
        undo: vi.fn(() => true),
        redo: vi.fn(),
        undoStamp: () => 1,
        redoStamp: () => undefined,
      },
    };
    const own = {
      canUndo: () => true,
      canRedo: () => false,
      undo: vi.fn(),
      redo: vi.fn(),
      subscribe: () => () => {},
      record: vi.fn(),
    };
    trialUndoBindings({ declaresUndo: true, marks, own, snapshots: undefined })?.undo();
    expect(marks.store.undo).toHaveBeenCalledOnce();
    expect(own.undo).not.toHaveBeenCalled();
  });

  it('steps an instrument history whose last step is newer than the last mark', () => {
    const marks = {
      moves: { undo: true, redo: false },
      store: {
        canUndo: () => true,
        canRedo: () => false,
        undo: vi.fn(() => true),
        redo: vi.fn(),
        undoStamp: () => 1,
        redoStamp: () => undefined,
      },
    };
    const own = {
      canUndo: () => true,
      canRedo: () => false,
      undo: vi.fn(),
      redo: vi.fn(),
      undoStamp: () => 2,
      redoStamp: () => undefined,
      subscribe: () => () => {},
      record: vi.fn(),
    };
    trialUndoBindings({ declaresUndo: true, marks, own, snapshots: undefined })?.undo();
    expect(own.undo).toHaveBeenCalledOnce();
    expect(marks.store.undo).not.toHaveBeenCalled();
  });

  it('steps a mark made or undone since the bindings were built', () => {
    let markUndo = false;
    let markRedo = false;
    const marks = {
      moves: { undo: false, redo: false },
      store: {
        canUndo: () => markUndo,
        canRedo: () => markRedo,
        undo: vi.fn(() => {
          markUndo = false;
          markRedo = true;
          return true;
        }),
        redo: vi.fn(() => true),
        undoStamp: () => (markUndo ? 3 : undefined),
        redoStamp: () => (markRedo ? 3 : undefined),
      },
    };
    const own = {
      canUndo: () => true,
      canRedo: () => true,
      undo: vi.fn(),
      redo: vi.fn(),
      undoStamp: () => 2,
      redoStamp: () => 4,
      subscribe: () => () => {},
      record: vi.fn(),
    };
    const bindings = trialUndoBindings({ declaresUndo: true, marks, own, snapshots: undefined });
    markUndo = true;
    bindings?.undo();
    bindings?.redo();
    expect(marks.store.undo).toHaveBeenCalledOnce();
    expect(marks.store.redo).toHaveBeenCalledOnce();
    expect(own.undo).not.toHaveBeenCalled();
    expect(own.redo).not.toHaveBeenCalled();
  });
});
