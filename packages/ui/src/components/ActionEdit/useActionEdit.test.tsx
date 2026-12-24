import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { ActionsProvider, ActionsScope, useActionsRegistry } from '@weasel-js/routing/react';
import { ActionDisabledReason, createDispatcher, dynamicActionId, type Action, type ActionsRegistry, type Dispatcher } from '@weasel-js/routing';
import { InlineRange } from '../InlineRange';
import { Slider } from '../Slider';
import { useActionEdit, type ActionEdit } from './useActionEdit';

interface Runs {
  start: unknown[];
  move: unknown[];
  end: string[];
}

function recording(runs: Runs): Action {
  return {
    id: 'width',
    label: 'Width',
    invoker: {
      timing: 'ongoing',
      start: (ctx) => {
        runs.start.push(ctx.params);
        return {
          onMove: (c) => { runs.move.push(c.params); },
          onEnd: (_c, reason) => { runs.end.push(reason); },
        };
      },
    },
  };
}

function Wire({ runs }: { runs: Runs }) {
  const reg = useActionsRegistry() as ActionsRegistry;
  useEffect(() => {
    const off = reg.register(recording(runs));
    reg.setDispatcher(createDispatcher({ getAction: (id) => reg.list().find((a) => a.id === id) }));
    return off;
  }, [reg, runs]);
  return null;
}

function Range() {
  const edit = useActionEdit(dynamicActionId('width'), (width: number) => ({ width }), 5);
  return (
    <InlineRange
      aria-label="Width" min={0} max={20} value={edit.shown}
      onValueInput={edit.onInput}
      onValueChange={edit.onChange}
      onValueCancel={edit.onCancel}
    />
  );
}

const FIVE = [{ value: 5 }];

function Thumbs() {
  const edit = useActionEdit(dynamicActionId('width'), (t: readonly { value: number }[]) => ({ width: t[0].value }), FIVE);
  return (
    <Slider
      aria-label="Width" min={0} max={10} step={1} thumbs={edit.shown}
      onInput={edit.onInput} onChange={edit.onChange} onCancel={edit.onCancel}
    />
  );
}

const setup = (ui: React.ReactElement) => {
  const runs: Runs = { start: [], move: [], end: [] };
  render(<ActionsProvider><Wire runs={runs} />{ui}</ActionsProvider>);
  return runs;
};

describe('useActionEdit', () => {
  it('runs a drag as one ongoing action: begun on the first move, moved on the rest, ended at the release', () => {
    const runs = setup(<Range />);
    const range = screen.getByLabelText('Width');
    fireEvent.pointerDown(range);
    fireEvent.input(range, { target: { value: '7' } });
    fireEvent.input(range, { target: { value: '9' } });
    expect(runs.start).toEqual([{ width: 7 }]);
    expect(runs.move).toEqual([{ width: 9 }]);
    expect(runs.end).toEqual([]);
    expect(range).toHaveValue('9');
    act(() => { fireEvent.change(range, { target: { value: '9' } }); });
    expect(runs.end).toEqual(['commit']);
  });

  it('ends the run as canceled on Escape', () => {
    const runs = setup(<Range />);
    const range = screen.getByLabelText('Width');
    fireEvent.pointerDown(range);
    fireEvent.input(range, { target: { value: '7' } });
    fireEvent.keyDown(range, { key: 'Escape' });
    expect(runs.end).toEqual(['cancel']);
    expect(runs.start).toHaveLength(1);
    expect(range).toHaveValue('5');
  });

  it('makes each key step a run of its own', () => {
    const runs = setup(<Thumbs />);
    const thumb = screen.getByRole('slider');
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(runs.start).toEqual([{ width: 6 }, { width: 6 }]);
    expect(runs.end).toEqual(['commit', 'commit']);
  });

  it('ends its run unkept when it takes another action or unmounts, and ignores the rest of the edit', () => {
    const runs: Runs = { start: [], move: [], end: [] };
    let edit!: ActionEdit<number>;
    function Bound({ id }: { id: string }) {
      edit = useActionEdit(dynamicActionId(id), (width: number) => ({ width }), 5);
      return <output>{edit.shown}</output>;
    }
    const at = (id: string | null) => <ActionsProvider><Wire runs={runs} />{id && <Bound id={id} />}</ActionsProvider>;
    const { rerender } = render(at('width'));
    act(() => edit.onInput(7));
    expect(screen.getByText('7')).toBeInTheDocument();
    rerender(at('other'));
    expect(runs.end).toEqual(['cancel']);
    expect(screen.getByText('5')).toBeInTheDocument();
    rerender(at('width'));
    act(() => { edit.onInput(8); edit.onChange(9); });
    expect(runs.start).toHaveLength(1);
    act(() => edit.onInput(8));
    expect(runs.start).toHaveLength(2);
    rerender(at(null));
    expect(runs.end).toEqual(['cancel', 'cancel']);
  });

  it('leaves the control at its value while a drag has no action to run', () => {
    render(<Range />);
    const range = screen.getByLabelText('Width');
    fireEvent.pointerDown(range);
    fireEvent.input(range, { target: { value: '9' } });
    expect(range).toHaveValue('5');
  });

  describe('drives one run per edit of the control', () => {
    /** Two controls of one action, in a registry of its own once isolated, with what the action's `enabled` answers. */
    const pair = () => {
      const runs: Runs = { start: [], move: [], end: [] };
      const gate = { open: true };
      const edits: Record<string, ActionEdit<number>> = {};
      let dispatcher!: Dispatcher;
      function Register() {
        const reg = useActionsRegistry() as ActionsRegistry;
        useEffect(() => {
          const off = reg.register({ ...recording(runs), enabled: () => gate.open || ActionDisabledReason.NotApplicable });
          dispatcher = createDispatcher({ getAction: (id) => reg.list().find((a) => a.id === id) });
          reg.setDispatcher(dispatcher);
          return off;
        }, [reg]);
        return null;
      }
      function Control({ name }: { name: string }) {
        const edit = useActionEdit(dynamicActionId('width'), (width: number) => ({ width }), 5);
        useEffect(() => { edits[name] = edit; });
        return <output aria-label={name}>{edit.shown}</output>;
      }
      const at = (own: boolean) => (
        <ActionsProvider>
          <Register />
          <ActionsScope isolate={own}>
            {own && <Register />}
            <Control name="a" />
            <Control name="b" />
          </ActionsScope>
        </ActionsProvider>
      );
      const { rerender } = render(at(false));
      return {
        runs, gate, edit: (name: string) => edits[name]!, shown: (name: string) => screen.getByLabelText(name).textContent,
        isolate: () => rerender(at(true)), cancelAll: () => dispatcher.cancelAll('cancel'),
      };
    };

    it('ends the edit unkept when another registry comes into scope, and ignores the rest of the drag', () => {
      const t = pair();
      act(() => t.edit('a').onInput(7));
      t.isolate();
      act(() => { t.edit('a').onInput(8); t.edit('a').onChange(8); });
      expect(t.runs).toEqual({ start: [{ width: 7 }], move: [], end: ['cancel'] });
      act(() => t.edit('a').onInput(9));
      expect(t.runs.start).toHaveLength(2);
    });

    it('drops the rest of a drag whose run the dispatcher canceled, and shows the value again at once', () => {
      const t = pair();
      act(() => t.edit('a').onInput(7));
      expect(t.shown('a')).toBe('7');
      act(() => t.cancelAll());
      expect(t.shown('a')).toBe('5');
      act(() => { t.edit('a').onInput(8); t.edit('a').onChange(8); });
      expect(t.runs).toEqual({ start: [{ width: 7 }], move: [], end: ['cancel'] });
    });

    it('drops the rest of a drag once another control has begun the same action', () => {
      const t = pair();
      act(() => t.edit('a').onInput(7));
      act(() => t.edit('b').onInput(3));
      expect([t.shown('a'), t.shown('b')]).toEqual(['5', '3']);
      act(() => t.edit('a').onChange(8));
      expect(t.runs).toEqual({ start: [{ width: 7 }, { width: 3 }], move: [], end: ['commit'] });
      act(() => t.edit('b').onChange(3));
      expect(t.runs.end).toEqual(['commit', 'commit']);
    });

    it('ignores a refused edit to its end, though the action could run by then', () => {
      const t = pair();
      t.gate.open = false;
      act(() => t.edit('a').onInput(7));
      t.gate.open = true;
      act(() => { t.edit('a').onInput(8); t.edit('a').onChange(8); });
      expect(t.runs.start).toEqual([]);
      act(() => t.edit('a').onChange(9));
      expect(t.runs).toMatchObject({ start: [{ width: 9 }], end: ['commit'] });
    });
  });
});
