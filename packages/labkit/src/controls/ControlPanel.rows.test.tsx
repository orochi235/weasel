import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

describe('<ControlPanel> rows', () => {
  it('keeps a paired leaf that is not one control on a row of its own', () => {
    const run = vi.fn();
    const schema = resolveConfigSchema(
      f.schema({
        wipe: f.action(run).label('Wipe').pair({ with: 'count', label: 'Run' }),
        count: f.number(3).label('Count'),
      }),
      [],
    );
    render(<ControlPanel schema={schema} config={{ count: 3 }} setConfig={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Wipe' }));
    expect(run).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Count')).toHaveValue('3');
  });

  it('draws a paired leaf with no partner beside it as a row of its own, under its own name', () => {
    const schema = resolveConfigSchema(
      f.schema({
        x: f.number(10).label('X').pair({ with: 'y', label: 'Offset' }),
        scale: f.number(1).label('Scale'),
        y: f.number(20).label('Y'),
      }),
      [],
    );
    const { container } = render(
      <ControlPanel schema={schema} config={{ x: 10, y: 20, scale: 1 }} setConfig={vi.fn()} />,
    );
    expect(screen.queryByText('Offset')).toBeNull();
    expect(container.querySelector('.lk-pair-cell')).toBeNull();
    expect(screen.getByLabelText('X')).toHaveValue('10');
    expect(screen.getByLabelText('Y')).toHaveValue('20');
  });

  it('keeps a paired list on a row that opens it', () => {
    const schema = resolveConfigSchema(
      f.schema({
        tags: f.list(['a'], f.string('')).label('Tags').pair({ with: 'count', label: 'Run' }),
        count: f.number(3).label('Count'),
      }),
      [],
    );
    render(<ControlPanel schema={schema} config={{ tags: ['a'], count: 3 }} setConfig={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Edit Tags' })).toBeInTheDocument();
  });

  it("reads an action row's label once, on the button that runs it", async () => {
    const run = vi.fn();
    const schema = resolveConfigSchema(f.schema({ wipe: f.action(run).label('Wipe') }), []);
    render(<ControlPanel schema={schema} config={{}} setConfig={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Wipe' });
    expect(screen.getAllByText('Wipe').every((el) => button.contains(el))).toBe(true);
    await userEvent.click(button);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('offers no auto toggle on a row whose unpinning would close a resolver cycle', async () => {
    const schema = resolveConfigSchema(
      f.schema({
        a: f
          .number(1)
          .label('A')
          .auto((c) => (c.b as number) + 1),
        b: f
          .number(2)
          .label('B')
          .auto((c) => (c.a as number) + 1),
      }),
      [],
    );
    render(<ControlPanel schema={schema} config={{ a: 1, b: 2 }} setConfig={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /A/ }));
    // A is auto now; B reading A while A reads B has no answer.
    expect(screen.queryByRole('button', { name: /B/ })).toBeNull();
    expect(screen.getByLabelText('B')).toHaveValue('2');
  });

  it('offers no auto toggle on a dialog row whose unpinning would close a resolver cycle', async () => {
    const schema = resolveConfigSchema(
      f.schema({
        a: f
          .number(1)
          .label('A')
          .auto((c) => (c.b as number) + 1),
        b: f
          .number(2)
          .label('B')
          .auto((c) => (c.a as number) + 1)
          .dialog(() => null),
      }),
      [],
    );
    render(<ControlPanel schema={schema} config={{ a: 1, b: 2 }} setConfig={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /A/ }));
    // The dialog's trigger is named by the row's label element, so read the accessible names, not aria-label.
    expect(screen.getAllByRole('button', { name: /B$/ })).toEqual([
      screen.getByRole('button', { name: 'Edit B' }),
    ]);
  });
});
