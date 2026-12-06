import { describe, expect, it } from 'vitest';
import { bar, bars, handle, installDockGeometry, press, release, setup, start } from './testing/dockHarness';

installDockGeometry();

const ghost = bar('ghost', { render: () => null });

describe('a drag beside a bar drawn as nothing', () => {
  it('calls nothing for a drop back in the slot the bar was drawn in', () => {
    const onChange = setup(start([['file', 'ghost', 'view']]), [...bars, ghost]);
    press(handle('File'), [50, 15], [[60, 15], [65, 15]]);
    release([65, 15]);
    expect(onChange).not.toHaveBeenCalled();
  });
});
