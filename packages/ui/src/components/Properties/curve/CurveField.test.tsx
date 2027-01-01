import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { cssColorLiteral } from '@weasel-js/paint';
import { assert, describe, expect, it, vi } from 'vitest';

// CurveEditor uses weasel's own bundled React and fails in jsdom.
// Mock it out, keeping the props it was handed so a test can play a drag through them.
const editor = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }));
vi.mock('../../CurveEditor', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../CurveEditor')>();
  return {
    ...real,
    CurveEditor: (props: Record<string, unknown>) => {
      editor.props = props;
      return <div data-testid="plot" tabIndex={0} />;
    },
  };
});

type Points = { x: number; y: number }[];
const drag = (moves: Points[], settled: Points) => {
  const props = editor.props as { onInput: (p: Points) => void; onChange: (p: Points) => void };
  for (const move of moves) props.onInput(move);
  props.onChange(settled);
};

import { CurveField } from './CurveField';
import { PropertyRow } from '../row/PropertyRow';
import s from './CurveField.module.css';

describe('CurveField', () => {
  it('flip button mirrors x → 1-x and resorts', () => {
    const onChange = vi.fn();
    render(
      <CurveField
        values={[0, -1, 0.3, 0.4, 1, 0.7]}
        min={-1}
        max={1}
        step={0.02}
        width={200}
        height={110}
        onChange={onChange}
      />,
    );
    screen.getByRole('button', { name: /flip horizontally/i }).click();
    expect(onChange).toHaveBeenCalledTimes(1);
    // After flip: (0,-1) → (1,-1), (0.3,0.4) → (0.7,0.4), (1,0.7) → (0,0.7).
    // Sort by x ascending: (0,0.7), (0.7,0.4), (1,-1).
    expect(onChange.mock.calls[0][0]).toEqual([0, 0.7, 0.7, 0.4, 1, -1]);
  });

  it('flip vertically mirrors y through (min+max)/2 and keeps x order', () => {
    const onChange = vi.fn();
    render(
      <CurveField
        values={[0, -1, 0.3, 0.4, 1, 0.7]}
        min={-1}
        max={1}
        step={0.02}
        width={200}
        height={110}
        onChange={onChange}
      />,
    );
    screen.getByRole('button', { name: /flip vertically/i }).click();
    expect(onChange).toHaveBeenCalledTimes(1);
    // (min+max)/2 = 0. -1 → 1, 0.4 → -0.4, 0.7 → -0.7. x order preserved.
    expect(onChange.mock.calls[0][0]).toEqual([0, 1, 0.3, -0.4, 1, -0.7]);
  });

  it('flip vertically with [0,1] range mirrors through 0.5', () => {
    const onChange = vi.fn();
    render(
      <CurveField
        values={[0, 0, 0.5, 0.25, 1, 1]}
        min={0}
        max={1}
        step={0.01}
        width={200}
        height={110}
        onChange={onChange}
      />,
    );
    screen.getByRole('button', { name: /flip vertically/i }).click();
    expect(onChange.mock.calls[0][0]).toEqual([0, 1, 0.5, 0.75, 1, 0]);
  });

  it('renders a band mark as a positioned overlay rect', () => {
    const { container } = render(
      <CurveField
        values={[0, 0, 1, 1]}
        min={0}
        max={1}
        step={0.01}
        width={200}
        height={110}
        marks={[{ kind: 'band', x: [0.2, 0.4], color: cssColorLiteral('#ffcc01') }]}
        onChange={() => {}}
      />,
    );
    const overlay = container.querySelector(`.${s.marks}`);
    assert(overlay);
    const rect = overlay.querySelector('rect');
    assert(rect);
    // x = 0.2 * 200 = 40; width = (0.4 - 0.2) * 200 = 40.
    expect(rect.getAttribute('x')).toBe('40');
    expect(rect.getAttribute('width')).toBe('40');
    expect(rect.getAttribute('fill')).toBe('#ffcc01');
  });

  it('renders a line mark as a positioned line', () => {
    const { container } = render(
      <CurveField
        values={[0, 0, 1, 1]}
        min={0}
        max={1}
        step={0.01}
        width={200}
        height={110}
        marks={[{ kind: 'line', x: 0.7, color: { ref: 'accent' } }]}
        onChange={() => {}}
      />,
    );
    const line = container.querySelector(`.${s.marks} line`);
    assert(line);
    expect(line.getAttribute('stroke')).toBe('var(--wzl-accent)');
    expect(line.getAttribute('x1')).toBe('140');
    expect(line.getAttribute('x2')).toBe('140');
  });

  it('omits the marks overlay when marks is undefined', () => {
    const { container } = render(
      <CurveField
        values={[0, 0, 1, 1]}
        min={0}
        max={1}
        step={0.01}
        width={200}
        height={110}
        onChange={() => {}}
      />,
    );
    expect(container.querySelector(`.${s.marks}`)).toBeNull();
  });

  it('commits a drag once through onChange when given no onInput', () => {
    const onChange = vi.fn();
    render(<CurveField values={[0, 0, 1, 1]} min={0} max={1} step={0.5} width={200} onChange={onChange} />);
    drag([[{ x: 0, y: 0.2 }, { x: 1, y: 1 }], [{ x: 0, y: 0.4 }, { x: 1, y: 1 }]], [{ x: 0, y: 0.4 }, { x: 1, y: 1 }]);
    expect(onChange.mock.calls).toEqual([[[0, 0.5, 1, 1]]]);
  });

  it('sends the moves to onInput and the settled curve to onChange, once, when given onInput', () => {
    const onChange = vi.fn();
    const onInput = vi.fn();
    render(
      <CurveField values={[0, 0, 1, 1]} min={0} max={1} step={0.5} width={200} onChange={onChange} onInput={onInput} />,
    );
    drag([[{ x: 0, y: 0.2 }, { x: 1, y: 1 }], [{ x: 0, y: 0.4 }, { x: 1, y: 1 }]], [{ x: 0, y: 0.4 }, { x: 1, y: 1 }]);
    expect(onInput).toHaveBeenCalledTimes(2);
    expect(onChange.mock.calls).toEqual([[[0, 0.5, 1, 1]]]);
  });

  it('snaps a dragged point exactly onto the step grid, counted from min', () => {
    const onChange = vi.fn();
    render(<CurveField values={[0, 0, 1, 1]} min={0} max={1} step={0.1} width={200} onChange={onChange} />);
    drag([], [{ x: 0, y: 0.31 }, { x: 1, y: 0.69 }]);
    expect(onChange.mock.calls).toEqual([[[0, 0.3, 1, 0.7]]]);
    render(<CurveField values={[0, 0.05, 1, 1]} min={0.05} max={1} step={0.1} width={200} onChange={onChange} />);
    drag([], [{ x: 0, y: 0.31 }, { x: 1, y: 1 }]);
    expect(onChange).toHaveBeenLastCalledWith([0, 0.35, 1, 1]);
  });

  it.each([[1, 1], [0.92, 0.9]])('snaps a height of %s near an off-grid boundary to %s', (y, expected) => {
    const onChange = vi.fn();
    render(<CurveField values={[0, 0, 1, 0]} min={0} max={1} step={0.3} width={200} onChange={onChange} />);
    drag([], [{ x: 0, y }, { x: 1, y: 0 }]);
    expect(onChange).toHaveBeenCalledWith([0, expected, 1, 0]);
  });

  it('holds a flip to the step grid and the range, as a drag is, and resets to the declared default as given', () => {
    const onChange = vi.fn();
    render(
      <CurveField values={[0, 0.3, 1, 1.2]} min={0} max={1} step={0.3} width={200} defaults={[0, 0.25, 1, 0.5]} onChange={onChange} />,
    );
    screen.getByRole('button', { name: /flip vertically/i }).click();
    screen.getByRole('button', { name: /flip horizontally/i }).click();
    screen.getByRole('button', { name: /reset/i }).click();
    expect(onChange.mock.calls).toEqual([[[0, 0.6, 1, 0]], [[0, 1, 1, 0.3]], [[0, 0.25, 1, 0.5]]]);
  });

  it('names its plot and the group holding its buttons by its row, or by its own aria-label', () => {
    const { unmount } = render(
      <PropertyRow label="Gamma" layout="block" group>
        <CurveField values={[0, 0, 1, 1]} min={0} max={1} step={0.01} width={200} onChange={() => {}} />
      </PropertyRow>,
    );
    const field = screen.getByRole('group', { name: 'Gamma' });
    expect(editor.props?.['aria-labelledby']).toBe(field.getAttribute('aria-labelledby'));
    expect(field).toContainElement(screen.getByRole('button', { name: /flip vertically/i }));
    unmount();
    render(<CurveField aria-label="Falloff" values={[0, 0, 1, 1]} min={0} max={1} step={0.01} width={200} onChange={() => {}} />);
    expect(editor.props?.['aria-label']).toBe('Falloff');
    expect(screen.getByRole('group', { name: 'Falloff' })).toContainElement(screen.getByRole('button', { name: /flip vertically/i }));
  });

  it('names its plot by a row label that is not text, as its group is', () => {
    render(
      <PropertyRow label={<strong>Contour</strong>} layout="block" group>
        <CurveField values={[0, 0, 1, 1]} min={0} max={1} step={0.01} width={200} onChange={() => {}} />
      </PropertyRow>,
    );
    const field = screen.getByRole('group', { name: 'Contour' });
    const by = editor.props?.['aria-labelledby'];
    expect(by).toBe(field.getAttribute('aria-labelledby'));
    expect(document.getElementById(String(by))).toHaveTextContent('Contour');
  });

  it('disables its buttons while disabled', () => {
    render(
      <CurveField values={[0, 0, 1, 1]} min={0} max={1} step={0.01} width={200} defaults={[0, 0.5, 1, 1]} onChange={() => {}} disabled />,
    );
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Flip horizontally', 'Flip vertically', 'Reset']);
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
  });
});

describe('CurveField edits its flat values, judged from where each edit began', () => {
  type Props = { onInput: (p: Points) => void; onChange: (p: Points) => void; onCancel: () => void };
  const props = () => editor.props as Props;

  /** A caller that writes each preview back, as a live one does. */
  function Live({ start, step, calls }: { start: number[]; step: number; calls: string[] }) {
    const [values, setValues] = useState(start);
    return (
      <CurveField
        values={values} min={0} max={1} step={step} width={200}
        onInput={(v) => { calls.push(`input ${v.join(',')}`); setValues(v); }}
        onChange={(v) => { calls.push(`change ${v.join(',')}`); setValues(v); }}
        onCancel={() => calls.push('cancel')}
      />
    );
  }

  it('leaves untouched points off the grid when another is dragged', () => {
    const onChange = vi.fn();
    render(<CurveField values={[0, 0.25, 1, 0.5]} min={0} max={1} step={0.3} width={200} onChange={onChange} />);
    drag([], [{ x: 0, y: 0.25 }, { x: 1, y: 0.8 }]);
    expect(onChange.mock.calls).toEqual([[[0, 0.25, 1, 0.9]]]);
  });

  it('keeps the heights of the points after one inserted mid-drag', () => {
    const onChange = vi.fn();
    render(<CurveField values={[0, 0.25, 1, 0.75]} min={0} max={1} step={0.1} width={200} onChange={onChange} />);
    drag([], [{ x: 0, y: 0.25 }, { x: 0.5, y: 0.42 }, { x: 1, y: 0.75 }]);
    expect(onChange.mock.calls).toEqual([[[0, 0.25, 0.5, 0.4, 1, 0.75]]]);
  });

  it('puts back the exact starting curve when a live drag is canceled', () => {
    const calls: string[] = [];
    render(<Live start={[0, 0.25, 1, 0.75]} step={0.1} calls={calls} />);
    act(() => props().onInput([{ x: 0, y: 0.25 }, { x: 1, y: 0.42 }]));
    act(() => props().onInput([{ x: 0, y: 0.25 }, { x: 1, y: 0.75 }]));
    act(() => props().onCancel());
    expect(calls.at(-1)).toBe('cancel');
    expect(calls).not.toContain('change');
    expect(calls.filter((c) => c.startsWith('input')).at(-1)).toBe('input 0,0.25,1,0.75');
  });

  it('ends the edit without restoring an anchor removed by the owner', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const onCancel = vi.fn();
    const field = (values: number[]) => (
      <CurveField values={values} min={0} max={1} step={0.1} width={200} onInput={onInput} onChange={onChange} onCancel={onCancel} />
    );
    const { rerender } = render(field([0, 0, 0.5, 0.4, 1, 1]));
    act(() => props().onInput([{ x: 0, y: 0 }, { x: 0.5, y: 0.65 }, { x: 1, y: 1 }]));
    rerender(field([0, 0, 1, 1]));
    act(() => props().onCancel());
    expect(onInput.mock.calls).toEqual([[[0, 0, 0.5, 0.7, 1, 1]]]);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([false, true])('keeps external changes to other anchors when the drag commits: %s', (commit) => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const onCancel = vi.fn();
    const field = (values: number[]) => (
      <CurveField values={values} min={0} max={1} step={0.1} width={200} onInput={onInput} onChange={onChange} onCancel={onCancel} />
    );
    const { rerender } = render(field([0, 0, 0.2, 0.3, 0.5, 0.4, 1, 1]));
    act(() => props().onInput([{ x: 0, y: 0 }, { x: 0.2, y: 0.3 }, { x: 0.5, y: 0.65 }, { x: 1, y: 1 }]));
    rerender(field([0, 0, 0.5, 0.7, 1, 0.83]));
    if (commit) {
      act(() => props().onChange([{ x: 0, y: 0 }, { x: 0.5, y: 0.8 }, { x: 1, y: 0.83 }]));
      expect(onChange).toHaveBeenCalledWith([0, 0, 0.5, 0.8, 1, 0.83]);
      expect(onCancel).not.toHaveBeenCalled();
    } else {
      act(() => props().onCancel());
      expect(onInput).toHaveBeenLastCalledWith([0, 0, 0.5, 0.4, 1, 0.83]);
      expect(onCancel).toHaveBeenCalledTimes(1);
    }
  });

  it('cancels a drag that snaps back to where it began', () => {
    const calls: string[] = [];
    render(<Live start={[0, 0.5, 1, 1]} step={0.1} calls={calls} />);
    act(() => props().onInput([{ x: 0, y: 0.62 }, { x: 1, y: 1 }]));
    act(() => props().onInput([{ x: 0, y: 0.52 }, { x: 1, y: 1 }]));
    act(() => props().onChange([{ x: 0, y: 0.52 }, { x: 1, y: 1 }]));
    expect(calls).toEqual(['input 0,0.6,1,1', 'input 0,0.5,1,1', 'cancel']);
  });

  it('flips horizontally without snapping heights, so flipping back restores the curve', () => {
    const onChange = vi.fn();
    const original = [0, 0.25, 0.8, 0.42, 1, 0.75];
    const field = (values: number[]) => <CurveField values={values} min={0} max={1} step={0.1} width={200} onChange={onChange} />;
    const { rerender } = render(field(original));
    screen.getByRole('button', { name: /flip horizontally/i }).click();
    expect(onChange.mock.calls).toEqual([[[0, 0.75, 0.2, 0.42, 1, 0.25]]]);
    rerender(field(onChange.mock.calls[0]![0]));
    screen.getByRole('button', { name: /flip horizontally/i }).click();
    expect(onChange).toHaveBeenLastCalledWith(original);
  });

  it.each([
    { axis: 'horizontally', values: [0, 0.1, 0.2, 0.15, 0.8, 0.15, 1, 0.1] },
    { axis: 'vertically', values: [0, 0.15, 1, 0.15] },
  ])('leaves a decimal curve symmetric $axis unchanged', ({ axis, values }) => {
    const onChange = vi.fn();
    const onInput = vi.fn();
    render(<CurveField values={values} min={0.1} max={0.2} step={0.1} width={200} onChange={onChange} onInput={onInput} />);
    screen.getByRole('button', { name: new RegExp(axis, 'i') }).click();
    expect(onChange).not.toHaveBeenCalled();
    expect(onInput).not.toHaveBeenCalled();
  });

  it('reports nothing for a flip that leaves the curve as it was', () => {
    const onChange = vi.fn();
    const onInput = vi.fn();
    render(
      <CurveField values={[0, 0.5, 1, 0.5]} min={0} max={1} step={0.1} width={200} onChange={onChange} onInput={onInput} />,
    );
    for (const name of [/flip horizontally/i, /flip vertically/i]) screen.getByRole('button', { name }).click();
    expect(onChange).not.toHaveBeenCalled();
    expect(onInput).not.toHaveBeenCalled();
  });
});

describe('CurveField offers its Reset while the curve differs from `defaults`', () => {
  const START = [0, 0, 1, 1];
  function Owned() {
    const [values, setValues] = useState(START);
    return (
      <>
        <CurveField values={values} min={0} max={1} step={0.1} width={200} defaults={START} onInput={setValues} onChange={setValues} />
        <button type="button" onClick={() => setValues(START)}>Undo</button>
      </>
    );
  }
  const reset = () => screen.queryByRole('button', { name: 'Reset' });
  const settle = (y: number) => act(() => drag([], [{ x: 0, y }, { x: 1, y: 1 }]));

  it('draws none at the default, and takes it away once the curve is dragged back or an undo puts it back', () => {
    render(<Owned />);
    expect(reset()).toBeNull();
    settle(0.4);
    expect(reset()).not.toBeNull();
    settle(0);
    expect(reset()).toBeNull();
    settle(0.4);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(reset()).toBeNull();
  });

  it('leaves focus on the plot when the press that resets the curve takes the button away', async () => {
    render(<Owned />);
    settle(0.4);
    act(() => reset()!.focus());
    fireEvent.click(reset()!);
    expect(reset()).toBeNull();
    await waitFor(() => expect(screen.getByTestId('plot')).toHaveFocus());
  });
});
