import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PrefScope } from '@weasel-js/prefs';
import { PrefsForm } from '@weasel-js/ui/components/Prefs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import { sectionTree } from './sectionTree';

afterEach(cleanup);

const options = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
] as const;
const resolved = resolveConfigSchema(
  f.schema({
    mode: f.enum('a', ['a', 'b']).labels(options).label('Mode').hidden().section('View'),
    zoom: f.number(1).label('Zoom').section('View'),
    tint: f.boolean(false).label('Tint').hidden().section('View'),
    grid: f.boolean(true).label('Grid').hidden().section('Lone'),
    width: f.number(1).label('Width').per('mode').section('Size'),
    jump: f.alias('grid').section('Shortcuts'),
    show: f.alias('tint').section('Shortcuts'),
  }),
);
const config = {
  mode: 'b',
  zoom: 1,
  tint: false,
  grid: true,
  width: { $by: 'mode', $in: { a: 2, b: 7 } },
};

function mount(section: string) {
  const tree = sectionTree(resolved, config);
  const onChange = vi.fn();
  render(
    <PrefsForm
      schema={tree.group}
      values={tree.values}
      layout="rail"
      defaultSection={section}
      onChange={onChange}
      scopes={new Map([['size.width', (tree.values.size as { width: PrefScope }).width]])}
    />,
  );
  return { tree, onChange };
}

describe('a leaf the rail leaves out, named by a leaf it draws', () => {
  it('is kept, hidden, at its own place, so an alias of it in another section draws and writes it', () => {
    const { tree, onChange } = mount('shortcuts');
    const tint = screen.getByRole('checkbox', { name: 'Tint' });
    fireEvent.click(tint);
    const [path, value] = onChange.mock.lastCall ?? [];
    expect(tree.pathAt(path)).toBe('tint');
    expect(value).toBe(true);
  });

  it('draws no page for a section that holds only such a leaf', () => {
    mount('shortcuts');
    expect(screen.getByRole('checkbox', { name: 'Grid' })).toBeInTheDocument();
    expect(document.querySelector('[data-pref-rail="lone"]')).toBeNull();
    expect(document.querySelector('[data-pref-rail="shortcuts"]')).not.toBeNull();
  });

  it('draws no row of its own where it is kept', () => {
    mount('view');
    expect(screen.getByRole('spinbutton', { name: 'Zoom' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Tint' })).toBeNull();
  });

  it('answers for a split by it, read where the rail keeps it', () => {
    mount('size');
    expect(screen.getByTitle('Mode: B')).toHaveTextContent('B');
  });

  it('stays out where nothing drawn names it', () => {
    const lone = resolveConfigSchema(
      f.schema({
        grid: f.boolean(true).hidden().section('View'),
        zoom: f.number(1).section('View'),
      }),
    );
    const { group } = sectionTree(lone, { grid: true, zoom: 1 });
    expect(Object.keys((group.children.view as { children: object }).children)).toEqual(['zoom']);
  });
});
