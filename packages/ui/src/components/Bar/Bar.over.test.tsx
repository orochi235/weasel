import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { PrefGroup, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { ToolOptionsBar } from '../ToolOptionsBar/ToolOptionsBar';
import { PrefsBar } from '../PrefsBar/PrefsBar';

afterEach(cleanup);

const flag = (name: string, extra: Record<string, unknown> = {}): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: false, control: 'toggle', ...extra }) as PrefLeaf;
const pointer = (of: string, name = ''): PrefLeaf => ({ kind: 'alias', name, description: '', default: undefined, of }) as PrefLeaf;

// The schema the settings live in, which the bar is not drawn from.
const dialog: PrefGroup = {
  name: 'Dialog',
  children: {
    on: flag('On'),
    open: flag('Open'),
    view: { name: 'View', showIf: { path: 'on' }, children: { grid: flag('Show grid', { enableIf: { path: 'open' } }) } },
  },
};
const bar: PrefGroup = {
  name: 'Tools',
  as: 'bar',
  children: { grid: pointer('view.grid'), more: { name: 'More', as: 'panel', children: { again: pointer('view.grid', 'Grid again') } } },
};

describe('Bar over another schema', () => {
  it('draws an alias as the leaf of that schema at its path, where the bar\'s own holds none', () => {
    const view = render(<PrefsBar schema={bar} values={{ on: true, open: true }} />);
    expect(screen.getByText('(alias: no pref at view.grid)')).toBeInTheDocument();
    view.unmount();
    render(<PrefsBar schema={bar} over={dialog} values={{ on: true, open: true, 'view.grid': true }} />);
    expect(screen.getByRole('button', { name: 'Show grid' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('writes at the leaf\'s path in that schema', () => {
    const onChange = vi.fn();
    render(<PrefsBar schema={bar} over={dialog} values={{ on: true, open: true }} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show grid' }));
    expect(onChange).toHaveBeenCalledWith('view.grid', true);
  });

  it('leaves the alias out while a group above its leaf in that schema is not shown, and disables it while the leaf is', () => {
    const hidden = render(<PrefsBar schema={bar} over={dialog} values={{ on: false, open: true }} />);
    expect(screen.queryByRole('button', { name: 'Show grid' })).toBeNull();
    hidden.unmount();
    render(<PrefsBar schema={bar} over={dialog} values={{ on: true, open: false }} />);
    expect(screen.getByRole('button', { name: 'Show grid' })).toBeDisabled();
  });

  it('draws the alias as a row of that leaf inside a group the bar opens from a button', () => {
    render(<PrefsBar schema={bar} over={dialog} values={{ on: true, open: true, 'view.grid': true }} />);
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Grid again', pressed: true })).toBeInTheDocument();
  });

  it('is handed on by a ToolOptionsBar to its bar', () => {
    render(<ToolOptionsBar label="Tool" schema={bar} over={dialog} values={{ on: true, open: true }} />);
    expect(screen.getByRole('button', { name: 'Show grid' })).toBeInTheDocument();
  });
});

describe('a condition of a Bar\'s own node that reads a pref of `over`', () => {
  const stored: PrefGroup = {
    name: 'Dialog',
    children: { slant: flag('Italic', { default: 'normal', encoding: { read: (held: unknown) => held === 'italic', write: (on: boolean) => (on ? 'italic' : 'normal') } }) },
  };
  const gated: PrefGroup = { name: 'Tools', as: 'bar', children: { tight: flag('Tight', { enableIf: { path: 'slant' } }) } };

  it('compares the value as that pref\'s control shows it', () => {
    const { rerender } = render(<PrefsBar schema={gated} over={stored} values={{ slant: 'normal' }} />);
    expect(screen.getByRole('button', { name: 'Tight' })).toBeDisabled();
    rerender(<PrefsBar schema={gated} over={stored} values={{ slant: 'italic' }} />);
    expect(screen.getByRole('button', { name: 'Tight' })).toBeEnabled();
  });

  it('compares the stored value with no `over` to say how it is shown', () => {
    render(<PrefsBar schema={gated} values={{ slant: 'normal' }} />);
    expect(screen.getByRole('button', { name: 'Tight' })).toBeEnabled();
  });

  it('draws an alias inside a menu group from a section it is over, as it does on the line', () => {
    const section: PrefSection = { name: 'Dialog', members: { 'view.grid': flag('Show grid') } };
    const withMenu: PrefGroup = {
      name: 'Tools',
      as: 'bar',
      children: { grid: pointer('view.grid'), view: { name: 'View', as: 'menu', children: { again: pointer('view.grid', 'Grid again') } } },
    };
    render(<PrefsBar schema={withMenu} over={section} values={{ 'view.grid': true }} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Show grid' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'View' }));
    expect(screen.getByRole('menuitemcheckbox', { name: /Grid again/ })).toHaveAttribute('aria-checked', 'true');
  });

  it('keeps the control a renderer gives an alias of a paired flag at the alias\'s own path, rather than fusing it', () => {
    const faces: PrefGroup = {
      name: 'Dialog',
      children: { face: { name: 'Face', children: { b: flag('Bold'), i: flag('Italic') } } },
    };
    const tools: PrefGroup = {
      name: 'Tools', as: 'bar',
      children: { b: { ...pointer('face.b'), pair: { with: 'i', label: 'Face' } } as PrefLeaf, i: pointer('face.i') },
    };
    render(<PrefsBar schema={tools} over={faces} values={{}} renderers={{ b: () => <span>Own bold</span> }} />);
    expect(screen.getByText('Own bold')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Italic' })).toBeInTheDocument();
  });

  it("asks its renderers for an alias by the alias's own path, then by its target's, on the line and in a popover", () => {
    const at = (words: string) => () => <span>{words}</span>;
    const values = { on: true, open: true };
    const { unmount } = render(<PrefsBar schema={bar} over={dialog} values={values} renderers={{ grid: at('own'), 'view.grid': at('target') }} />);
    expect(screen.getByText('own')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    expect(screen.getByText('target')).toBeInTheDocument();
    unmount();
    render(<PrefsBar schema={bar} over={dialog} values={values} renderers={{ 'view.grid': at('target') }} />);
    expect(screen.getByText('target')).toBeInTheDocument();
  });
});
