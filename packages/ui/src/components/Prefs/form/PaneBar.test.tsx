import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithIcons } from '../../../testing/withIcons';
import { PrefsForm, type PrefsFormProps } from './PrefsForm';

afterEach(cleanup);

const flag = (name: string, more: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: false, ...more }) as PrefLeaf;

const form = (children: PrefGroup['children'], more: Partial<PrefsFormProps> = {}) =>
  renderWithIcons(<PrefsForm layout="list" schema={{ name: 'Root', children }} values={{}} onChange={() => {}} {...more} />);

describe('a bar in a form', () => {
  it('draws a hidden leaf where the form reveals them', () => {
    const tools: PrefGroup = { name: 'Tools', as: 'bar', children: { a: flag('Shown'), b: flag('Debug', { hidden: true }) } };
    const { unmount } = form({ tools });
    expect(screen.queryAllByLabelText('Debug')).toEqual([]);
    unmount();
    form({ tools }, { showHidden: true });
    expect(screen.queryAllByLabelText('Debug')).not.toEqual([]);
  });

  const more: PrefGroup = { name: 'More', as: 'menu', children: { a: flag('Snap') } };
  const button = () => screen.getByRole('button', { name: 'More' });

  it.each([
    ['its own', { on: flag('On'), tools: { name: 'Tools', as: 'bar', children: { more: { ...more, enableIf: { path: 'on' } } } } }],
    ["the bar's", { on: flag('On'), tools: { name: 'Tools', as: 'bar', enableIf: { path: 'on' }, children: { more } } }],
    ["an outer group's", { on: flag('On'), outer: { name: 'Outer', enableIf: { path: 'on' }, children: { tools: { name: 'Tools', as: 'bar', children: { more } } } } }],
  ] satisfies Array<[string, PrefGroup['children']]>)('holds a menu shut while %s condition fails', (_, children) => {
    const { unmount } = form(children);
    expect(button()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(button());
    expect(screen.queryByRole('menu')).toBeNull();
    unmount();
    form(children, { values: { on: true } });
    expect(button()).not.toHaveAttribute('aria-disabled');
  });

  it('only dims a group its owner names in `disabledPaths`, and its menu still opens', () => {
    form({ tools: { name: 'Tools', as: 'bar', children: { more } } }, { disabledPaths: new Set(['tools', 'tools.more']) });
    expect(button()).not.toHaveAttribute('aria-disabled');
  });

  it('uses displayed defaults for conditions and applies holds to individual rows', () => {
    form({
      enabled: flag('Enabled', { default: true }),
      tools: {
        name: 'Tools', as: 'bar', children: {
          more: { ...more, children: { a: flag('Snap', { showIf: { path: 'enabled' } }), b: flag('Grid') } },
        },
      },
    }, { disabledPaths: new Set(['tools.more.a']) });
    fireEvent.click(button());
    expect(screen.getByRole('menuitemcheckbox', { name: 'Snap' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('menuitemcheckbox', { name: 'Grid' })).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('opens a held group when a switch inside it stays enabled', () => {
    form({
      tools: {
        name: 'Tools', as: 'bar', children: {
          more: { ...more, enableIf: { path: 'tools.more.on' }, children: { ...more.children, on: flag('Enable') } },
        },
      },
    });
    fireEvent.click(button());
    expect(screen.getByRole('menuitemcheckbox', { name: 'Enable' })).not.toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('menuitemcheckbox', { name: 'Snap' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('draws an alias in a menu as the leaf it shows, wherever that leaf sits', () => {
    const quick = { kind: 'alias', name: '', description: '', default: undefined, of: 'view.grid' } as PrefLeaf;
    form({
      view: { name: 'View', children: { grid: flag('Show grid') } },
      tools: { name: 'Tools', as: 'bar', children: { more: { name: 'More', as: 'menu', children: { quick } } } },
    }, { values: { view: { grid: true } } });
    fireEvent.click(button());
    expect(screen.getByRole('menuitemcheckbox', { name: 'Show grid' })).toHaveAttribute('aria-checked', 'true');
  });
});
