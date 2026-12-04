import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GroupTabs } from './GroupTabs';

afterEach(cleanup);

describe('GroupTabs', () => {
  it('draws nothing for no tabs', () => {
    const { container } = render(<GroupTabs tabs={[]} />);
    expect(container.childElementCount).toBe(0);
  });

  it('starts on a tab that arrives after it rendered with none', () => {
    const { rerender } = render(<GroupTabs tabs={[]} />);
    rerender(<GroupTabs tabs={[{ id: 'a', name: 'Ay', content: 'ay rows' }]} />);
    expect(screen.getByText('ay rows')).toBeTruthy();
  });
});
