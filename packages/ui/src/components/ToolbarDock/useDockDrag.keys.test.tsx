import { describe, expect, it } from 'vitest';
import { act, fireEvent } from '@testing-library/react';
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
