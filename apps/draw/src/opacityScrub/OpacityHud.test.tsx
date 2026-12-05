import { afterEach, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { OpacityHud } from './OpacityHud';

afterEach(() => cleanup());

it('keeps reading the last percent while it fades out', () => {
  const { container, rerender } = render(<OpacityHud percent={60} />);
  rerender(<OpacityHud percent={null} />);
  expect(container.textContent).toBe('Opacity 60%');
});
