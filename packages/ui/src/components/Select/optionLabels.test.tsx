import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { optionCells, withIcon } from './optionLabels';
import listbox from './listbox.module.css';

afterEach(cleanup);

describe('withIcon', () => {
  it('keeps no icon box for an icon React draws nothing for', () => {
    const shown = false as boolean;
    for (const icon of [shown && <svg />, '', null, undefined]) {
      const { container, unmount } = render(<>{withIcon(icon, 'Red')}</>);
      expect(container.querySelector(`.${listbox.optionIcon}`)).toBeNull();
      unmount();
    }
  });

  it('draws a box for a real icon, before the label cell', () => {
    const { container } = render(<>{optionCells(<svg />, 'Red')}</>);
    expect(container.querySelector(`.${listbox.optionIcon} + .${listbox.optionText}`)).not.toBeNull();
  });
});
