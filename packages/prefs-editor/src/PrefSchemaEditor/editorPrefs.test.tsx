import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, renderHook, screen, within } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { useEditorSize, type PrefSchemaEditorPrefs } from './editorPrefs';
import { PrefSchemaEditor } from './PrefSchemaEditor';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(cleanup);

const SCHEMA: PrefGroup = { name: 'Prefs', children: { grid: { kind: 'boolean', name: 'Show grid', description: '', default: true } } };

const dialog = () => within(screen.getByRole('dialog', { name: 'Schema editor preferences' }));
const open = () => fireEvent.click(screen.getByRole('button', { name: 'Preferences' }));

describe('PrefSchemaEditor preferences', () => {
  it('opens its own settings from the bar, each at its default', () => {
    renderWithIcons(<PrefSchemaEditor schema={SCHEMA} onChange={() => {}} />);
    open();
    expect(dialog().getByRole('checkbox', { name: 'Select what is dropped' })).toBeChecked();
    fireEvent.click(dialog().getByRole('checkbox', { name: 'Select what is dropped' }));
    expect(dialog().getByRole('checkbox', { name: 'Select what is dropped' })).not.toBeChecked();
  });

  it('reads and writes the host\'s store when it is given one', () => {
    const values = { preview: { selectDropped: false } };
    const set = vi.fn();
    const store = { subscribe: () => () => {}, values: () => values, set } as unknown as PrefSchemaEditorPrefs;
    renderWithIcons(<PrefSchemaEditor schema={SCHEMA} onChange={() => {}} prefs={store} />);
    open();
    const box = dialog().getByRole('checkbox', { name: 'Select what is dropped' });
    expect(box).not.toBeChecked();
    fireEvent.click(box);
    expect(set).toHaveBeenCalledWith('preview.selectDropped', true);
  });

  it('opens each pane at the size the store holds, and writes a resize to it', () => {
    const values = { layout: { structureWidth: 420 } };
    const set = vi.fn();
    const store = { subscribe: () => () => {}, values: () => values, set } as unknown as PrefSchemaEditorPrefs;
    renderWithIcons(<PrefSchemaEditor schema={SCHEMA} onChange={() => {}} prefs={store} unplaced={{ name: '', children: { snap: { kind: 'boolean', name: 'Snap', description: '', default: false } } }} />);
    const structure = screen.getByRole('separator', { name: 'Resize structure' });
    expect(structure).toHaveAttribute('aria-valuenow', '420');
    fireEvent.keyDown(structure, { key: 'ArrowRight' });
    expect(set).toHaveBeenCalledWith('layout.structureWidth', 421);
    expect(structure).toHaveAttribute('aria-valuenow', '421');
    // A store that holds no size leaves a pane at its default.
    const unplaced = screen.getByRole('separator', { name: 'Resize unplaced' });
    expect(unplaced).toHaveAttribute('aria-valuenow', '180');
    fireEvent.keyDown(unplaced, { key: 'ArrowUp' });
    expect(set).toHaveBeenCalledWith('layout.unplacedHeight', 181);
  });

  it('opens the preview\'s rail at the width the store holds, and writes a resize to it', () => {
    const values = { layout: { previewRailWidth: 250 } };
    const set = vi.fn();
    const store = { subscribe: () => () => {}, values: () => values, set } as unknown as PrefSchemaEditorPrefs;
    renderWithIcons(<PrefSchemaEditor schema={SCHEMA} onChange={() => {}} prefs={store} />);
    const rail = screen.getByRole('separator', { name: 'Resize sections' });
    expect(rail).toHaveAttribute('aria-valuenow', '250');
    fireEvent.keyDown(rail, { key: 'ArrowRight' });
    expect(set).toHaveBeenCalledWith('layout.previewRailWidth', 251);
  });

  it('lists no pane size among its settings', () => {
    renderWithIcons(<PrefSchemaEditor schema={SCHEMA} onChange={() => {}} />);
    open();
    expect(dialog().queryByText('Layout')).toBeNull();
    expect(dialog().queryByText('structureWidth')).toBeNull();
  });
});

describe('useEditorSize', () => {
  it('shows the size the settings hold once a drag is written to them, so a later reset shows too', () => {
    let values: Record<string, unknown> = { layout: { structureWidth: 300 } };
    const prefs = { values, set: (_path: string, v: unknown) => { values = { layout: { structureWidth: v } }; }, selectDropped: true };
    const { result, rerender } = renderHook(() => useEditorSize('structureWidth', { ...prefs, values }));
    act(() => result.current.onInput(360));
    expect(result.current.value).toBe(360);
    act(() => result.current.onChange(360));
    values = { layout: { structureWidth: 250 } };
    rerender();
    expect(result.current.value).toBe(250);
  });

  it('keeps a drag for as long as it is mounted with no settings to write it to', () => {
    const { result } = renderHook(() => useEditorSize('structureWidth'));
    act(() => result.current.onInput(360));
    act(() => result.current.onChange(360));
    expect(result.current.value).toBe(360);
  });
});
