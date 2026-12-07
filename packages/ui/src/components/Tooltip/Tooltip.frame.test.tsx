import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Tooltip } from './Tooltip';

describe('Tooltip in a positioned portal container', () => {
  it('adds no frame to the container while closed, and one once open', () => {
    const container = document.createElement('div');
    container.style.position = 'relative';
    document.body.appendChild(container);
    try {
      const at = (open: boolean) => (
        <Tooltip open={open} anchorRect={{ x: 10, y: 10, width: 0, height: 0 }} portalContainer={container}>Tip</Tooltip>
      );
      const { rerender, unmount } = render(at(false));
      expect(container.querySelector('[data-weasel-overlay-frame]')).toBeNull();
      rerender(at(true));
      expect(container.querySelector('[data-weasel-overlay-frame]')).not.toBeNull();
      unmount();
    } finally {
      container.remove();
    }
  });
});
