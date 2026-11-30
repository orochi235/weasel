import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import s from '../DitherDemo.module.css';

afterEach(cleanup);

test('the threshold readout keeps one width from one digit to three', () => {
  const { getAllByTestId } = render(
    <output>
      {['9', '99', '255'].map((v) => <span key={v} data-testid="readout" className={s.readout}>{v}</span>)}
    </output>,
  );
  const widths = getAllByTestId('readout').map((el) => el.getBoundingClientRect().width);
  expect(widths[0]).toBeGreaterThan(0);
  expect(widths[0]).toBeCloseTo(widths[2]!, 1);
  expect(widths[1]).toBeCloseTo(widths[2]!, 1);
});
