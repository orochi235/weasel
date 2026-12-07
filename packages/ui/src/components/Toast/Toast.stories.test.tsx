import { afterEach, expect, it } from 'vitest';
import type { ComponentType } from 'react';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { Interactive } from './Toast.stories';

const Story = Interactive.render as unknown as ComponentType;

afterEach(cleanup);

it('the Interactive story opens on an empty queue each time it mounts', () => {
  const first = renderWithIcons(<Story />);
  act(() => { fireEvent.click(screen.getByRole('button', { name: 'danger (sticky)' })); });
  expect(screen.getByText('Export failed')).toBeTruthy();
  first.unmount();
  renderWithIcons(<Story />);
  expect(screen.queryByText('Export failed')).toBeNull();
});
