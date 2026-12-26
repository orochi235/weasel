import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { Tree } from '@weasel-js/ui/components/Tree';

afterEach(cleanup);

// Whether a control can take focus is the stylesheet's to say.
test.each([
  ['display: none', { display: 'none' }],
  ['visibility: hidden', { visibility: 'hidden' }],
] as const)('Right steps into a row\'s first control past one under %s', async (_, style) => {
  const controls = <><span style={style}><button type="button">No</button></span><button type="button">Yes</button></>;
  render(<Tree aria-label="T" nodes={[{ id: 'a', label: 'A', controls }]} />);
  screen.getByRole('row').focus();
  await userEvent.keyboard('{ArrowRight}');
  expect(document.activeElement).toBe(screen.getByText('Yes'));
});
