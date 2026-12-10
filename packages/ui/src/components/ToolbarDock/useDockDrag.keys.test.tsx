import { describe, expect, it } from 'vitest';
import { act, fireEvent } from '@testing-library/react';
import { useDockHandle } from './dockContext';
import { placeWords } from './dockDrop';
import type { DockSpec } from './layout';
import { bar, bars, handle, installDockGeometry, setup, start } from './testing/dockHarness';

installDockGeometry();

const key = (el: Element, k: string) => act(() => void fireEvent.keyDown(el, { key: k, altKey: true }));
const ghost = bar('ghost', { render: () => null });

describe('Alt+arrows past a row of bars drawn as nothing', () => {
  it('steps over the row to the next one that draws a bar', () => {
    const onChange = setup(start([['file'], ['ghost'], ['view']]), [bars[0]!, bars[1]!, ghost]);
    key(handle('File'), 'ArrowDown');
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['ghost'], ['file', 'view']]);
  });
});

describe('Alt+arrows in a row whose direction differs from the handle’s', () => {
  it('follows the row as drawn, not the handle', () => {
    const onChange = setup(start([['file', 'view', 'shape']]));
    document.querySelector<HTMLElement>('[data-dock-row]')!.style.direction = 'rtl';
    handle('File').style.direction = 'ltr';
    key(handle('File'), 'ArrowRight');
    expect(onChange).not.toHaveBeenCalled();
    key(handle('File'), 'ArrowLeft');
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['view', 'file', 'shape']]);
  });
});

describe('what a keyboard move announces', () => {
  it('names the dock the bar moved into', () => {
    setup(start([['file']], [], [['view']]));
    key(handle('File'), 'ArrowDown');
    expect(document.querySelector('[data-dock-announce]')).toHaveTextContent('File toolbar, left dock, column 1, position 1 of 1');
    key(handle('File'), 'ArrowRight');
    expect(document.querySelector('[data-dock-announce]')).toHaveTextContent('File toolbar, bottom dock, row 1, position 2 of 2');
  });

  it('tells apart docks on one edge, by their labels or else by their order', () => {
    const three: DockSpec[] = [{ id: 'a', edge: 'top' }, { id: 'b', edge: 'top' }, { id: 'c', edge: 'bottom', label: 'Status' }];
    const one = { ...bars[0]!, docks: ['a', 'b', 'c'] };
    const at = (dock: string) => placeWords({ docks: { [dock]: [['file']] }, floating: {} }, three, one);
    expect([at('a'), at('b'), at('c')]).toEqual([
      'File toolbar, top dock 1, row 1, position 1 of 1',
      'File toolbar, top dock 2, row 1, position 1 of 1',
      'File toolbar, Status, row 1, position 1 of 1',
    ]);
  });
});

function Custom() {
  const h = useDockHandle();
  return <span {...h?.props}>Grip</span>;
}

describe('a custom bar built on useDockHandle', () => {
  it('keeps focus on its handle once a keyboard move draws it in another dock', () => {
    setup(start([['custom', 'file']]), [bar('custom', { render: () => <Custom /> }), bars[0]!]);
    handle('Custom').focus();
    key(handle('Custom'), 'ArrowDown');
    expect(document.querySelector('[data-dock="left"]')).toContainElement(handle('Custom'));
    expect(handle('Custom')).toHaveFocus();
  });
});
