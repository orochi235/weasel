import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';

afterEach(cleanup);

const edgeOf = (name: string) => getComputedStyle(screen.getByRole('checkbox', { name })).borderTopColor;

test('an invalid box keeps its error edge checked, indeterminate, or not', () => {
  render(
    <>
      <Checkbox invalid>Rest</Checkbox>
      <Checkbox invalid defaultSelected>Checked</Checkbox>
      <Checkbox invalid indeterminate>Mixed</Checkbox>
      <Checkbox defaultSelected>Valid</Checkbox>
    </>,
  );
  const error = edgeOf('Rest');
  expect(edgeOf('Checked')).toBe(error);
  expect(edgeOf('Mixed')).toBe(error);
  expect(edgeOf('Valid')).not.toBe(error);
});
