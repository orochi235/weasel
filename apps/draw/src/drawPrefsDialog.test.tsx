import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { LeafContext } from '@weasel-js/ui/components/Prefs';
import { loneLeafContext } from '@weasel-js/ui/components/PrefsSource';
import { RegistryEnumControl, SurfacesEditor } from './drawPrefsDialog';
import { PREFS, type WeaselDrawPrefRegistryEnum } from './prefs';
import { RegistryEnumSourcesContext } from './registry/RegistrySelect';

function ctxFor(value: unknown, setValue = vi.fn()): LeafContext {
  return loneLeafContext('ui.surfaces', PREFS.children.ui.children.surfaces as LeafContext['pref'], value, setValue);
}

describe('SurfacesEditor', () => {
  it('shows each panel flag from the stored value', () => {
    render(<SurfacesEditor ctx={ctxFor({ layers: { collapsed: true } })} />);
    expect((screen.getByLabelText('Collapse Layers') as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText('Hide Layers') as HTMLInputElement).checked).toBe(false);
  });

  it('writes one flag and keeps the rest of the map', () => {
    const setValue = vi.fn();
    render(<SurfacesEditor ctx={ctxFor({ layers: { collapsed: true } }, setValue)} />);
    fireEvent.click(screen.getByLabelText('Hide Layers'));
    expect(setValue).toHaveBeenCalledWith({ layers: { collapsed: true, hidden: true } });
  });

  it('lists the chrome that is not a surface asset, with a hidden flag and no collapsed one', () => {
    const setValue = vi.fn();
    render(<SurfacesEditor ctx={ctxFor({ statusBar: { hidden: true } }, setValue)} />);
    expect((screen.getByLabelText('Hide Status bar') as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByLabelText('Collapse Status bar')).toBeNull();
    fireEvent.click(screen.getByLabelText('Hide Tools'));
    expect(setValue).toHaveBeenCalledWith({ statusBar: { hidden: true }, tools: { hidden: true } });
  });

  it('hides one piece of chrome alone on Alt-click, and shows every piece on a second', () => {
    let value: unknown = { layers: { collapsed: true } };
    const setValue = vi.fn((next: unknown) => { value = next; });
    const { rerender } = render(<SurfacesEditor ctx={ctxFor(value, setValue)} />);
    fireEvent.click(screen.getByLabelText('Hide Layers'), { altKey: true });
    rerender(<SurfacesEditor ctx={ctxFor(value, setValue)} />);
    const hidden = () => screen.getAllByLabelText(/^Hide /).filter((b) => (b as HTMLInputElement).checked).map((b) => b.getAttribute('aria-label'));
    expect(hidden()).toEqual(['Hide Layers']);
    expect((value as Record<string, { collapsed?: boolean }>).layers?.collapsed).toBe(true);
    fireEvent.click(screen.getByLabelText('Hide Layers'), { altKey: true });
    rerender(<SurfacesEditor ctx={ctxFor(value, setValue)} />);
    expect(hidden()).toEqual([]);
  });

  it('collapses one panel alone on Alt-click, and expands every panel on a second', () => {
    let value: unknown = {};
    const setValue = vi.fn((next: unknown) => { value = next; });
    const { rerender } = render(<SurfacesEditor ctx={ctxFor(value, setValue)} />);
    const collapsed = () => screen.getAllByLabelText(/^Collapse /).filter((b) => (b as HTMLInputElement).checked).map((b) => b.getAttribute('aria-label'));
    fireEvent.click(screen.getByLabelText('Collapse Layers'), { altKey: true });
    rerender(<SurfacesEditor ctx={ctxFor(value, setValue)} />);
    expect(collapsed()).toEqual(['Collapse Layers']);
    fireEvent.click(screen.getByLabelText('Collapse Layers'), { altKey: true });
    rerender(<SurfacesEditor ctx={ctxFor(value, setValue)} />);
    expect(collapsed()).toEqual([]);
  });

  it('offers Collapsed only for a row shown as a panel, and keeps the stored flag across a switch', () => {
    const { rerender } = render(<SurfacesEditor ctx={ctxFor({})} />);
    expect(screen.queryByLabelText('Collapse File')).toBeNull();
    expect(screen.getByLabelText('Collapse Layers')).toBeTruthy();
    rerender(<SurfacesEditor ctx={ctxFor({ file: { surface: 'panel', collapsed: true } })} />);
    expect((screen.getByLabelText('Collapse File') as HTMLInputElement).checked).toBe(true);
    rerender(<SurfacesEditor ctx={ctxFor({ file: { surface: 'bar', collapsed: true } })} />);
    expect(screen.queryByLabelText('Collapse File')).toBeNull();
    rerender(<SurfacesEditor ctx={ctxFor({ layers: { surface: 'bar' } })} />);
    expect(screen.queryByLabelText('Collapse Layers')).toBeNull();
  });

  it('solos a collapse over panel rows only, leaving rows on another surface unwritten', () => {
    let value: unknown = { layers: { surface: 'bar' } };
    const setValue = vi.fn((next: unknown) => { value = next; });
    render(<SurfacesEditor ctx={ctxFor(value, setValue)} />);
    fireEvent.click(screen.getByLabelText('Collapse Colors'), { altKey: true });
    const next = value as Record<string, { collapsed?: boolean; surface?: string }>;
    expect(next.colors?.collapsed).toBe(true);
    expect(next.layers).toEqual({ surface: 'bar' });
    expect(next.file).toBeUndefined();
    expect(next.history?.collapsed ?? false).toBe(false);
  });

  it('offers a surface choice only for an asset that allows more than one', () => {
    render(<SurfacesEditor ctx={ctxFor({ path: { surface: 'menu' } })} />);
    expect(screen.getByRole('button', { name: /Show Path as/ }).textContent).toMatch(/Menu/);
    expect(screen.queryByRole('button', { name: /Show Properties as/ })).toBeNull();
  });
});

describe('RegistryEnumControl', () => {
  const sources = { tools: () => [{ value: 'rect', label: 'Rectangle' }, { value: 'ellipse', label: 'Ellipse' }] };
  const pref = (control?: 'select' | 'radio'): WeaselDrawPrefRegistryEnum => ({
    kind: 'registry-enum', source: 'tools', name: 'Last used tool', description: '', default: 'rect', ...(control ? { control } : {}),
  });
  const ctx = (control: 'select' | 'radio' | undefined, setValue = vi.fn(), value: unknown = 'rect'): LeafContext =>
    loneLeafContext('tools.lastTool', pref(control) as LeafContext['pref'], value, setValue);

  it('shows the default for a value that is not a string', () => {
    for (const value of [undefined, 3]) {
      const { unmount } = render(
        <RegistryEnumSourcesContext.Provider value={sources}>
          <RegistryEnumControl {...ctx('radio', vi.fn(), value)} />
        </RegistryEnumSourcesContext.Provider>,
      );
      expect((screen.getByRole('radio', { name: 'Rectangle' }) as HTMLInputElement).checked).toBe(true);
      unmount();
    }
  });

  it('draws radios for a leaf whose control is radio, and its row as a group', () => {
    const setValue = vi.fn();
    render(
      <RegistryEnumSourcesContext.Provider value={sources}>
        <RegistryEnumControl {...ctx('radio', setValue)} />
      </RegistryEnumSourcesContext.Provider>,
    );
    expect(screen.getByRole('radiogroup', { name: 'Last used tool' })).toBeTruthy();
    expect((screen.getByRole('radio', { name: 'Rectangle' }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Ellipse' }));
    expect(setValue).toHaveBeenCalledWith('ellipse');
    expect(typeof RegistryEnumControl.group === 'function' && RegistryEnumControl.group(ctx('radio'))).toBe(true);
  });

  it('keeps the dropdown, in a labeled row, for one naming no control or select', () => {
    for (const control of [undefined, 'select'] as const) {
      const { unmount } = render(
        <RegistryEnumSourcesContext.Provider value={sources}>
          <RegistryEnumControl {...ctx(control)} />
        </RegistryEnumSourcesContext.Provider>,
      );
      expect(screen.queryByRole('radiogroup')).toBeNull();
      expect(screen.getByRole('button', { name: /Last used tool/ })).toBeTruthy();
      expect(typeof RegistryEnumControl.group === 'function' && RegistryEnumControl.group(ctx(control))).toBe(false);
      unmount();
    }
  });
});
