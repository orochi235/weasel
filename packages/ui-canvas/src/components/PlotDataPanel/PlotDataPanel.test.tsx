import type { GanttData, PieData, PlotData, TimelineData } from '@weasel-js/plot';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { pick } from '@weasel-js/ui/testing/selectRow';
import { plotSchemaOf } from '@weasel-js/plot';
import { PlotDataPanel } from './PlotDataPanel';

function Host({ initial, onChange }: { initial: PlotData; onChange?: (next: PlotData, label: string) => void }) {
  const [data, setData] = useState(initial);
  return <PlotDataPanel data={data} onChange={(next, label) => { setData(next); onChange?.(next, label); }} />;
}

const PIE: PieData = { kind: 'pie', slices: [{ label: 'Dogs', value: 3 }, { label: 'Cats', value: 2 }] };

describe('PlotDataPanel', () => {
  it('discards pending fields when the chart kind changes', () => {
    const onChange = vi.fn();
    const { rerender } = render(<PlotDataPanel data={{ ...PIE, title: 'Pie' }} onChange={onChange} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), { target: { value: 'Pending' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Value of Dogs' }), { target: { value: '10' } });
    rerender(<PlotDataPanel data={{ kind: 'gantt', title: 'Schedule', sections: [] }} onChange={onChange} />);
    const title = screen.getByRole('textbox', { name: 'Title' });
    expect(title).toHaveValue('Schedule');
    fireEvent.blur(title);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('authors a pie from nothing: adds slices and names them', () => {
    const onChange = vi.fn();
    render(<Host initial={{ kind: 'pie', slices: [] }} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add slice' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add slice' }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'pie', slices: [{ label: 'Slice 1', value: 1 }, { label: 'Slice 2', value: 1 }] }, 'Add slice');
    const label = screen.getByRole('textbox', { name: 'Label of Slice 2' });
    fireEvent.change(label, { target: { value: 'Fish' } });
    fireEvent.blur(label);
    expect(onChange.mock.lastCall![0].slices[1]).toEqual({ label: 'Fish', value: 1 });
  });

  it('removes a row and sets a chart field', () => {
    const onChange = vi.fn();
    render(<Host initial={PIE} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Dogs' }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'pie', slices: [{ label: 'Cats', value: 2 }] }, 'Remove slice');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show values' }));
    expect(onChange.mock.lastCall![0]).toMatchObject({ showData: true });
  });

  it('inserts a row after the one whose button is pressed', () => {
    const onChange = vi.fn();
    render(<Host initial={PIE} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Insert slice after Dogs' }));
    expect(onChange.mock.lastCall![0].slices.map((s: { label: string }) => s.label)).toEqual(['Dogs', 'Slice 3', 'Cats']);
    expect(onChange.mock.lastCall![1]).toBe('Add slice');
  });

  it('moves a gantt task to another section from its section picker', () => {
    const onChange = vi.fn();
    const gantt: GanttData = { kind: 'gantt', sections: [
      { name: 'A', tasks: [{ name: 'one', start: { kind: 'previous' }, end: { kind: 'duration', amount: 1, unit: 'd' } }] },
      { name: 'B', tasks: [] },
    ] };
    render(<Host initial={gantt} onChange={onChange} />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Show details' })[0]!);
    pick('Section of one', '2. B');
    expect(onChange.mock.lastCall![0].sections.map((s: { tasks: unknown[] }) => s.tasks.length)).toEqual([0, 1]);
  });

  it('keeps the next task on its own row when a task moves to another section, and on it when the host declines', () => {
    const task = (name: string) => ({ name, start: { kind: 'previous' as const }, end: { kind: 'duration' as const, amount: 1, unit: 'd' as const } });
    const gantt: GanttData = { kind: 'gantt', sections: [{ name: 'A', tasks: [task('one'), task('two')] }, { name: 'B', tasks: [task('three')] }] };
    const openBoth = () => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Show details' })[0]!);
      fireEvent.click(screen.getAllByRole('button', { name: 'Show details' })[0]!);
    };
    const accepted = render(<Host initial={gantt} />);
    openBoth();
    const two = screen.getByRole('textbox', { name: 'Task of two' });
    pick('Section of one', '2. B');
    expect(screen.getByRole('textbox', { name: 'Task of two' })).toBe(two);
    expect(screen.getAllByRole('textbox', { name: /^Task of / }).map((t) => (t as HTMLInputElement).value)).toEqual(['two', 'three', 'one']);
    accepted.unmount();

    render(<PlotDataPanel data={gantt} onChange={() => {}} />);
    openBoth();
    const declined = screen.getByRole('textbox', { name: 'Task of two' });
    pick('Section of one', '2. B');
    expect(screen.getByRole('textbox', { name: 'Task of two' })).toBe(declined);
    expect(screen.getAllByRole('textbox', { name: /^Task of / })).toHaveLength(3);
  });

  it('keeps the surviving event row when clearing one of two identical events', () => {
    const timeline: TimelineData = { kind: 'timeline', sections: [{ periods: [{ label: 'Review', events: ['Start', 'Check', 'Check'] }] }] };
    render(<Host initial={timeline} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show details' }));
    const [start, removed, survivor] = screen.getAllByRole('textbox', { name: /^Event of event / });
    fireEvent.change(start!, { target: { value: 'Begin' } });
    fireEvent.blur(start!);
    expect(screen.getByRole('textbox', { name: 'Event of event 1' })).toBe(start);
    expect(start).toHaveValue('Begin');
    fireEvent.change(removed!, { target: { value: '' } });
    fireEvent.blur(removed!);
    expect(screen.getByRole('textbox', { name: 'Event of event 2' })).toBe(survivor);
  });

  it('opens a row onto the tables it holds', () => {
    const onChange = vi.fn();
    const timeline: TimelineData = { kind: 'timeline', sections: [{ name: 'Early', periods: [{ label: '2001', events: [] }] }] };
    render(<Host initial={timeline} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add period' }));
    expect(onChange.mock.lastCall![0].sections[0].periods).toEqual([{ label: '2001', events: [] }, { label: 'Period 2', events: [] }]);
  });

  it('keeps a row open on its item when a row above it is removed', () => {
    const timeline: TimelineData = { kind: 'timeline', sections: ['A', 'B', 'C'].map((name) => ({ name, periods: [] })) };
    render(<Host initial={timeline} />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Show details' })[2]!);
    expect(screen.getAllByRole('button', { name: 'Hide details' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Remove A' }));
    const toggles = screen.getAllByRole('button', { name: /details$/ }).map((b) => b.getAttribute('aria-label'));
    expect(toggles).toEqual(['Show details', 'Hide details']);
  });

  it('keeps surviving Sankey controls in place when removing a node removes its neighbor too', () => {
    render(<Host initial={{ kind: 'sankey', links: [
      { source: 'A', target: 'B', value: 1 }, { source: 'C', target: 'D', value: 1 },
    ] }} />);
    const c = screen.getByRole('textbox', { name: 'Node of C' });
    const d = screen.getByRole('textbox', { name: 'Node of D' });
    fireEvent.click(screen.getByRole('button', { name: 'Remove A' }));
    expect(screen.queryByRole('textbox', { name: 'Node of B' })).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Node of C' })).toBe(c);
    expect(screen.getByRole('textbox', { name: 'Node of D' })).toBe(d);
  });

  it('settles a plot draft on its item after the host undoes a reorder', () => {
    const onChange = vi.fn();
    const reversed: PieData = { ...PIE, slices: [...PIE.slices].reverse() };
    const { rerender } = render(<PlotDataPanel data={reversed} onChange={onChange} />);
    const cats = screen.getByRole('textbox', { name: 'Label of Cats' });
    fireEvent.change(cats, { target: { value: 'Fish' } });
    rerender(<PlotDataPanel data={PIE} onChange={onChange} />);
    expect(screen.getByRole('textbox', { name: 'Label of Cats' })).toBe(cats);
    fireEvent.blur(cats);
    expect(onChange).toHaveBeenLastCalledWith({ ...PIE, slices: [PIE.slices[0], { label: 'Fish', value: 2 }] }, 'Edit label');
  });

  it('omits the Category column on range charts and holds insertion until there is a series', () => {
    const onChange = vi.fn();
    render(<Host initial={{ kind: 'xychart', x: { kind: 'range', min: 0, max: 10 }, series: [] }} onChange={onChange} />);
    expect(screen.queryByRole('columnheader', { name: 'Category' })).toBeNull();
    const add = screen.getByRole('button', { name: 'Add row' });
    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(add).toHaveAccessibleDescription('Add a series first');
    fireEvent.click(add);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Add series' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add row' }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ series: [expect.objectContaining({ values: [0] })] }), 'Add row');
  });

  it('marks the edited XY bound invalid when it equals the other bound', () => {
    const onChange = vi.fn();
    render(<Host initial={{ kind: 'xychart', y: { min: 0, max: 10 }, series: [] }} onChange={onChange} />);
    const from = screen.getByRole('spinbutton', { name: 'Y from' });
    fireEvent.focus(from);
    fireEvent.change(from, { target: { value: '10' } });
    fireEvent.blur(from);
    expect(from).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('The two explicit Y bounds must be different.');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows a cell edit\'s error on its cell, and a row action\'s at its table', () => {
    const table = plotSchemaOf(PIE).tables[0]!;
    const original = table.columns;
    const columns = vi.spyOn(table, 'columns').mockImplementation((d, scope) => original(d, scope).map((c) => (
      c.key === 'label' ? { ...c, set: () => { throw new Error('label taken'); } } : c
    )));
    // Spied before the render: the view reads `remove` off the table as it renders its buttons.
    const remove = vi.spyOn(table, 'remove').mockImplementation(() => { throw new Error('cannot remove'); });
    const onChange = vi.fn();
    render(<Host initial={PIE} onChange={onChange} />);
    const cats = screen.getByRole('textbox', { name: 'Label of Cats' });
    fireEvent.change(cats, { target: { value: 'Dogs' } });
    fireEvent.blur(cats);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('label taken');
    expect(cats).toHaveAttribute('aria-invalid', 'true');
    expect(cats.getAttribute('aria-describedby')?.split(' ')).toContain(alert.id);
    expect(screen.getByRole('textbox', { name: 'Label of Dogs' })).not.toHaveAttribute('aria-invalid');
    columns.mockRestore();

    fireEvent.click(screen.getByRole('button', { name: 'Remove Dogs' }));
    expect(screen.getByRole('alert')).toHaveTextContent('cannot remove');
    expect(screen.getByRole('textbox', { name: 'Label of Cats' })).not.toHaveAttribute('aria-invalid');
    expect(onChange).not.toHaveBeenCalled();
    remove.mockRestore();
  });

  it('drops a failed edit\'s error once a different chart is passed in, and lets the host\'s own error through', () => {
    const field = plotSchemaOf(PIE).fields.find((f) => f.key === 'showData')!;
    const set = vi.spyOn(field, 'set').mockImplementationOnce(() => { throw new Error('no such value'); });
    const { rerender } = render(<PlotDataPanel data={PIE} onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show values' }));
    expect(screen.getByText('no such value')).toBeInTheDocument();
    rerender(<PlotDataPanel data={{ ...PIE, slices: PIE.slices.slice(1) }} onChange={vi.fn()} />);
    expect(screen.queryByText('no such value')).toBeNull();
    // Back to the chart it failed on, unchanged: the error stays dropped.
    rerender(<PlotDataPanel data={PIE} onChange={vi.fn()} />);
    expect(screen.queryByText('no such value')).toBeNull();
    set.mockRestore();
    const host = () => { throw new Error('host failed'); };
    rerender(<PlotDataPanel data={PIE} onChange={host} />);
    const thrown: unknown[] = [];
    const onError = (e: ErrorEvent) => { thrown.push(e.error); e.preventDefault(); };
    window.addEventListener('error', onError);
    try {
      fireEvent.click(screen.getByRole('checkbox', { name: 'Show values' }));
    } catch (e) {
      thrown.push(e);
    } finally {
      window.removeEventListener('error', onError);
    }
    expect(thrown).toEqual([expect.objectContaining({ message: 'host failed' })]);
    expect(screen.queryByText('host failed')).toBeNull();
  });
});
