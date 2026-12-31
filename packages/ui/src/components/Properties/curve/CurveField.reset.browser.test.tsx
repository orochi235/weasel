import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { CurveField } from '@weasel-js/ui/components/Properties';

// The jsdom tests stand in for the plot, so that the real one takes focus is asked here.

afterEach(cleanup);

const START = [0, 0, 1, 1];

function Owned() {
  const [values, setValues] = useState(START);
  return <CurveField aria-label="Falloff" values={values} min={0} max={1} step={0.1} width={200} defaults={START} onChange={setValues} />;
}

test('a Reset pressed by keyboard goes, and leaves focus on the plot, ahead of the flip buttons', async () => {
  render(<Owned />);
  expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Flip vertically' }));
  screen.getByRole('button', { name: 'Reset' }).focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull());
  const field = screen.getAllByRole('group', { name: 'Falloff' })[0]!;
  await waitFor(() => expect(field.contains(document.activeElement)).toBe(true));
  expect(document.activeElement!.closest('button')).toBeNull();
});
