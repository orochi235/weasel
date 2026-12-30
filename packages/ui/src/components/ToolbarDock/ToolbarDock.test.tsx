import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { PrefBarLead } from '@weasel-js/prefs';
import { Bar, type BarOrientation } from '../Bar';
import { barNodeChildren } from '../PrefsBar';
import { ToolbarDock } from './ToolbarDock';
import { useReportDockLeast } from './dockContext';
import type { DockBar, DockSpec, ToolbarLayout } from './layout';

const docks: DockSpec[] = [
  { id: 'top', edge: 'top' },
  { id: 'left', edge: 'left' },
];

function bar(id: string, label: string, lead?: PrefBarLead, vertical?: boolean): DockBar {
  return {
    id,
    label,
    docks: ['top', 'left'],
    vertical,
    render: (orientation: BarOrientation) => (
      <Bar
        label={label}
        lead={lead}
        orientation={orientation}
      >
        {barNodeChildren([{ kind: 'cell', path: `${id}.go`, content: <button type="button">{`${label} go`}</button> }], { cells: () => [] })}
      </Bar>
    ),
  };
}

const bars = [bar('file', 'File', 'label'), bar('view', 'View', 'label'), bar('shape', 'Shape', undefined, true)];
const layout: ToolbarLayout = { docks: { top: [['file', 'view'], ['shape']] }, floating: {} };

/** A bar that reports a least length of 50. */
function Least() {
  useReportDockLeast(50);
  return <span>least</span>;
}

describe('ToolbarDock', () => {
  it('draws each bar in its row, the workspace in the middle, and no room for an empty dock', () => {
    const { container } = render(
      <ToolbarDock docks={docks} bars={bars} layout={layout}>
        <div data-testid="workspace" />
      </ToolbarDock>,
    );
    const rows = container.querySelectorAll('[data-dock="top"] > [data-dock-row]');
    expect(rows).toHaveLength(2);
    expect(within(rows[0] as HTMLElement).getAllByRole('toolbar').map((t) => t.getAttribute('aria-label'))).toEqual(['File', 'View']);
    expect(within(rows[1] as HTMLElement).getAllByRole('toolbar').map((t) => t.getAttribute('aria-label'))).toEqual(['Shape']);
    expect(container.querySelector('[data-dock-edge="left"]')).toBeNull();
    expect(screen.getByTestId('workspace')).toBeInTheDocument();
    expect(container.firstElementChild).not.toHaveAttribute('role');
  });

  it('takes no room for a dock whose bars all draw nothing, and puts them back in their rows when they draw again', () => {
    const hidden = (id: string, label: string, shown: boolean): DockBar => {
      const base = bar(id, label, 'label');
      return { ...base, render: (o) => (shown ? base.render(o) : null) };
    };
    const offered = (shown: boolean) => [hidden('file', 'File', shown), hidden('view', 'View', shown), hidden('shape', 'Shape', shown)];
    const { container, rerender } = render(<ToolbarDock docks={docks} bars={offered(false)} layout={layout} />);
    expect(container.querySelector('[data-dock-edge="top"]')).toBeNull();
    rerender(<ToolbarDock docks={docks} bars={offered(true)} layout={layout} />);
    const rows = container.querySelectorAll('[data-dock="top"] > [data-dock-row]');
    expect([...rows].map((row) => within(row as HTMLElement).getAllByRole('toolbar').map((t) => t.getAttribute('aria-label'))))
      .toEqual([['File', 'View'], ['Shape']]);
  });

  it('draws a left dock’s bars vertical', () => {
    render(<ToolbarDock docks={docks} bars={bars} layout={{ docks: { left: [['shape']] }, floating: {} }} />);
    expect(screen.getByRole('toolbar', { name: 'Shape' })).toHaveAttribute('aria-orientation', 'vertical');
    expect(screen.getByRole('toolbar', { name: 'File' })).toHaveAttribute('aria-orientation', 'horizontal');
  });

  it('draws a bar a layout put in a left dock in its home dock instead, horizontal, when it may not run vertical', () => {
    const { container } = render(<ToolbarDock docks={docks} bars={bars} layout={{ docks: { left: [['file', 'shape']] }, floating: {} }} />);
    expect(container.querySelector('[data-dock="top"] [data-dock-bar="file"]')).not.toBeNull();
    expect(screen.getByRole('toolbar', { name: 'File' })).toHaveAttribute('aria-orientation', 'horizontal');
    expect(container.querySelector('[data-dock="left"] [data-dock-bar="shape"]')).not.toBeNull();
  });

  it('keeps a hidden, unfocusable lead on a bar when the dock is not movable', () => {
    render(<ToolbarDock docks={docks} bars={bars} layout={layout} />);
    const lead = screen.getByRole('toolbar', { name: 'File' }).querySelector(':scope > [data-bar-lead]');
    expect(lead).toHaveAttribute('aria-hidden', 'true');
    expect(lead).not.toHaveAttribute('tabindex');
    expect(screen.queryByRole('button', { name: /^Move / })).toBeNull();
  });

  it('makes a movable bar’s lead a focusable handle named for moving it, its name standing in for the grip', () => {
    render(<ToolbarDock docks={docks} bars={bars} layout={layout} movable onLayoutChange={() => {}} />);
    const handle = screen.getByRole('button', { name: 'Move File toolbar' });
    expect(handle.parentElement).toBe(screen.getByRole('toolbar', { name: 'File' }));
    expect(handle).toHaveAttribute('data-bar-lead');
    expect(handle).toHaveAttribute('tabindex', '0');
    expect(handle).not.toHaveAttribute('aria-hidden');
    expect(handle).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown');
    expect(handle.querySelector('svg')).toBeNull();
    expect(handle).toHaveTextContent(/^File$/);
  });

  it('gives a movable bar with no lead a handle holding only the grip, named the same', () => {
    render(<ToolbarDock docks={docks} bars={bars} layout={layout} movable onLayoutChange={() => {}} />);
    const handle = screen.getByRole('button', { name: 'Move Shape toolbar' });
    expect(handle.parentElement).toBe(screen.getByRole('toolbar', { name: 'Shape' }));
    expect(handle).toHaveAttribute('data-bar-lead');
    expect(handle.children).toHaveLength(1);
    expect(handle).toHaveTextContent(/^$/);
  });

  it('draws no handle on a bar outside any dock', () => {
    render(<>{bars[2]!.render('horizontal')}</>);
    expect(screen.getByRole('toolbar', { name: 'Shape' }).querySelector('[data-bar-lead]')).toBeNull();
  });

  it('warns once of a bar that can enter none of its docks and may not float, and draws it nowhere', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const lost: DockBar = { ...bar('lost', 'Lost'), docks: ['lefft', 'left'] };
    const { rerender } = render(<ToolbarDock docks={docks} bars={[...bars, lost]} layout={layout} />);
    rerender(<ToolbarDock docks={docks} bars={[...bars, lost]} layout={{ ...layout }} />);
    expect(screen.queryByText('Lost go')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain('bar "lost" lists docks ["lefft","left"]');
    warn.mockRestore();
  });

  it('drops a bar’s least length once what reported it is gone', () => {
    const sized = (with_: boolean): DockBar => ({ id: 'file', label: 'File', docks: ['top'], render: () => (with_ ? <Least /> : <span>plain</span>) });
    const { rerender } = render(<ToolbarDock docks={docks} bars={[sized(true)]} layout={layout} />);
    const slot = () => document.querySelector<HTMLElement>('[data-dock-bar="file"]')!;
    expect(slot().style.getPropertyValue('--dock-least')).toBe('50px');
    rerender(<ToolbarDock docks={docks} bars={[sized(false)]} layout={layout} />);
    expect(slot().style.getPropertyValue('--dock-least')).toBe('');
  });

  it('warns again of a bar that still has nowhere to go once the docks on offer change', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const stray: DockBar = { ...bar('stray', 'Stray'), docks: ['side'] };
    const { rerender } = render(<ToolbarDock docks={docks} bars={[stray]} layout={layout} />);
    rerender(<ToolbarDock docks={[{ id: 'bottom', edge: 'bottom' }]} bars={[stray]} layout={layout} />);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[1]![0]).toContain('The docks on offer are "bottom" (bottom)');
    warn.mockRestore();
  });

  // A proxy: the record of warnings is out of reach, so a dock mounted afresh warning again shows the last one let it go.
  it('keeps no record of a warning once its dock unmounts', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const gone: DockBar = { ...bar('gone', 'Gone'), docks: ['nowhere'] };
    render(<ToolbarDock docks={docks} bars={[gone]} layout={layout} />).unmount();
    render(<ToolbarDock docks={docks} bars={[gone]} layout={layout} />);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
