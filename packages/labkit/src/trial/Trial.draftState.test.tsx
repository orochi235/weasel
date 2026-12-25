import { act, fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import type { RenderContext } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { useTrialState } from '../state/useTrialState';
import { useTrialHistory } from './trialHistory';

interface S {
  x: number;
}
interface C {
  size: number;
}

let ctx: RenderContext<S, C>;
let handle: ReturnType<typeof useTrialState<S, C>>;

function Reader() {
  handle = useTrialState<S, C>();
  return <output aria-label="x">{handle.state.x}</output>;
}

const dragging = defineInstrument({
  name: 'Dragging',
  config: f.schema({ size: f.number(1) }),
  initialState: (): S => ({ x: 0 }),
  render: (c) => {
    ctx = c as unknown as RenderContext<S, C>;
    return <Reader />;
  },
});

const mount = () => renderSettled(<Lab instruments={[dragging]} />, { wrapper: withIcons });
const x = () => screen.getByLabelText('x').textContent;
const undo = () => screen.getByRole('button', { name: 'Undo' });
const redo = () => screen.getByRole('button', { name: 'Redo' });
const draft = (n: number) => act(() => ctx.draftState({ x: n }));
const set = (n: number) => act(() => ctx.setState({ x: n }));

afterEach(() => {
  vi.useRealTimers();
});

describe('draftState', () => {
  it('shows each draft, and makes one step of a run and the write that settles it', async () => {
    await mount();
    draft(1);
    expect(x()).toBe('1');
    draft(2);
    set(3);
    expect(x()).toBe('3');
    fireEvent.click(undo());
    expect(x()).toBe('0');
    expect(undo()).toBeDisabled();
    fireEvent.click(redo());
    expect(x()).toBe('3');
  });

  it('keeps the step open through a pause', async () => {
    await mount();
    const start = Date.now();
    draft(1);
    const now = vi.spyOn(Date, 'now').mockReturnValue(start + 60_000);
    draft(2);
    set(3);
    now.mockRestore();
    fireEvent.click(undo());
    expect(x()).toBe('0');
  });

  it('starts a new step after one settles, and leaves plain writes a step each', async () => {
    await mount();
    draft(1);
    set(2);
    draft(3);
    set(4);
    set(5);
    for (const want of ['4', '2', '0']) {
      fireEvent.click(undo());
      expect(x()).toBe(want);
    }
    expect(undo()).toBeDisabled();
  });

  it('leaves no step when it settles where it began, and keeps the one before', async () => {
    await mount();
    set(1);
    draft(2);
    draft(1);
    draft(3);
    set(1);
    fireEvent.click(undo());
    expect(x()).toBe('0');
    expect(undo()).toBeDisabled();
  });

  it('records nothing for a draft that returns the state it was given', async () => {
    await mount();
    act(() => ctx.draftState((s) => s));
    expect(undo()).toBeDisabled();
  });

  it('keeps redo for a setState that changes nothing, as a plain value or an updater', async () => {
    await mount();
    set(1);
    fireEvent.click(undo());
    act(() => ctx.setState((s) => s));
    act(() => ctx.setState(handle.state));
    expect(redo()).toBeEnabled();
    fireEvent.click(redo());
    expect(x()).toBe('1');
  });

  it('runs a setState updater once', async () => {
    await mount();
    const updater = vi.fn((s: S) => ({ x: s.x + 1 }));
    act(() => ctx.setState(updater));
    expect(updater).toHaveBeenCalledOnce();
    expect(x()).toBe('1');
  });

  it('settles a run of drafts with a setState that changes nothing, and leaves no step where it ends where it began', async () => {
    await mount();
    draft(2);
    draft(0);
    act(() => ctx.setState((s) => s));
    expect(x()).toBe('0');
    expect(undo()).toBeDisabled();
  });

  it('ends its step where a config write intervenes', async () => {
    await mount();
    draft(1);
    act(() => ctx.setConfig('size', 2));
    set(2);
    fireEvent.click(undo());
    expect(x()).toBe('1');
    expect(ctx.config.size).toBe(2);
    fireEvent.click(undo());
    expect(ctx.config.size).toBe(1);
    fireEvent.click(undo());
    expect(x()).toBe('0');
  });

  it('starts a new step after an undo mid-drag', async () => {
    await mount();
    draft(1);
    fireEvent.click(undo());
    expect(x()).toBe('0');
    draft(2);
    set(3);
    fireEvent.click(undo());
    expect(x()).toBe('0');
    expect(undo()).toBeDisabled();
  });

  it('reaches the trial from useTrialState', async () => {
    await mount();
    act(() => handle.draftState((s) => ({ x: s.x + 1 })));
    act(() => handle.draftState((s) => ({ x: s.x + 1 })));
    act(() => handle.setState((s) => ({ x: s.x + 1 })));
    expect(x()).toBe('3');
    fireEvent.click(undo());
    expect(x()).toBe('0');
    expect(undo()).toBeDisabled();
  });

  it('records nothing over a history the instrument mounts', async () => {
    const record = vi.fn();
    const own = {
      canUndo: () => false,
      canRedo: () => false,
      undo: () => {},
      redo: () => {},
      subscribe: () => () => {},
      record,
    };
    function Own() {
      useTrialHistory(own as never);
      return <Reader />;
    }
    const owning = defineInstrument({
      name: 'Owning',
      config: f.schema({ size: f.number(1) }),
      initialState: (): S => ({ x: 0 }),
      render: (c) => {
        ctx = c as unknown as RenderContext<S, C>;
        return <Own />;
      },
    });
    await renderSettled(<Lab instruments={[owning]} />, { wrapper: withIcons });
    draft(1);
    set(2);
    expect(x()).toBe('2');
    expect(record).not.toHaveBeenCalled();
  });
});
