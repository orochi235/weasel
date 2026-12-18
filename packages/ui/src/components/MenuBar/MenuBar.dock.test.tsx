import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ActionsProvider } from '@weasel-js/routing/react';
import { pref, type PrefGroup } from '@weasel-js/prefs';
import { bar, bars, handle, installDockGeometry, press, release, setup, start, wrapper } from '../ToolbarDock/testing/dockHarness';
import { MenuBar } from './MenuBar';

installDockGeometry();

/** Two menus, with a readout after them drawn on a `Bar` of its own. */
const SCHEMA: PrefGroup = pref.group('', {
  file: pref.group('File', { hidden: pref.boolean('Hidden', false) }, { as: 'menu' }),
  zoom: pref.number('Zoom', 100),
  view: pref.group('View', { grid: pref.boolean('Grid', true) }, { as: 'menu' }),
});
const menu = bar('menu', { float: true, render: () => <ActionsProvider><MenuBar schema={SCHEMA} /></ActionsProvider> });
const key = (k: string) => act(() => void fireEvent.keyDown(handle('Menu'), { key: k, altKey: true }));

describe('a MenuBar in a movable ToolbarDock', () => {
  it('draws one handle, ahead of its titles', () => {
    setup(start([['menu']]), [menu]);
    expect(document.querySelectorAll('[data-dock-handle]')).toHaveLength(1);
    const before = handle('Menu').compareDocumentPosition(screen.getByRole('menubar'));
    expect(before & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('menubar')).not.toContainElement(handle('Menu'));
  });

  it('moves and floats by its handle’s keys, which keeps focus', () => {
    const onChange = setup(start([['menu', 'file']]), [menu, bars[0]!]);
    handle('Menu').focus();
    key('ArrowRight');
    expect(onChange.mock.lastCall![0].docks.top).toEqual([['file', 'menu']]);
    expect(handle('Menu')).toHaveFocus();
    key('Enter');
    expect(Object.keys(onChange.mock.lastCall![0].floating)).toEqual(['menu']);
  });

  it('moves by a drag of its handle', () => {
    const onChange = setup(start([['menu', 'file']]), [menu, bars[0]!]);
    press(handle('Menu'), [5, 15], [[60, 15], [190, 15]]);
    release([190, 15]);
    expect(onChange.mock.lastCall![0].docks.top).toEqual([['file', 'menu']]);
    expect(wrapper('menu')).toContainElement(screen.getByRole('menubar'));
  });

  it('draws no handle outside a dock', () => {
    render(<ActionsProvider><MenuBar schema={SCHEMA} /></ActionsProvider>);
    expect(document.querySelector('[data-dock-handle]')).toBeNull();
  });
});
