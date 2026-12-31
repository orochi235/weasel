/** A row's write can add or take away rows, which a bar's and a menu bar's open menu show without being reopened. */
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { ActionsProvider } from '@weasel-js/routing/react';
import { pref, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs';
import { MenuBar } from '../../MenuBar/MenuBar';
import { BarMenu } from './BarMenu';

afterEach(cleanup);

const PADS = { kind: 'map', name: 'Pads', description: '', default: {}, item: pref.number('Pad', 0) } as unknown as PrefLeaf;
const VIEW: PrefGroup = pref.group('View', { pads: PADS }, { as: 'menu' });

function InBar() {
  const [pads, setPads] = useState<unknown>({});
  return <BarMenu label="View" schema={VIEW} values={() => pads} onChange={(_, v) => setPads(v)} />;
}

function InMenuBar() {
  const [values, setValues] = useState<Record<string, unknown>>({ 'view.pads': {} });
  return <MenuBar schema={pref.group('', { view: VIEW })} values={values} onChange={(path, v) => setValues({ [path]: v })} />;
}

const deepest = () => screen.getAllByRole('menu').at(-1)!;
const key = (el: HTMLElement, name: string) => act(() => { fireEvent.keyDown(el, { key: name }); });

describe.each([['BarMenu', InBar, 'button'], ['MenuBar', InMenuBar, 'menuitem']] as const)('a menu %s has open', (_, Host, role) => {
  it('gains the row of a map entry its Add row adds, keeping focus and the highlight', async () => {
    await renderSettled(<ActionsProvider><Host /></ActionsProvider>);
    const title = screen.getByRole(role, { name: 'View' });
    if (role === 'button') act(() => { fireEvent.click(title, { detail: 0 }); });
    else key(title, 'Enter');
    const root = deepest();
    key(root, 'ArrowRight');
    const pads = deepest();
    expect(pads).not.toBe(root);

    const add = screen.getByRole('textbox', { name: /Add Pad/ });
    act(() => { add.focus(); });
    act(() => { fireEvent.change(add, { target: { value: 'top' } }); });
    key(add, 'Enter');
    expect(screen.getByRole('menuitem', { name: /^top/ })).toBeTruthy();
    expect(deepest()).toBe(pads);
    expect(pads.contains(document.activeElement)).toBe(true);
    expect(pads.getAttribute('aria-activedescendant')).toBe(screen.getByRole('menuitem', { name: /^Add Pad/ }).id);
    expect(screen.getByRole('menuitem', { name: 'Remove Pad' })).toBeTruthy();
  });
});
