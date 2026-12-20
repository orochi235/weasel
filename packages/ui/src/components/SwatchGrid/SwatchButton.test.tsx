import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SwatchButton, type SwatchApply } from './SwatchButton';

const RED = { value: '#ff0000ff', label: 'Red' };
const APPLY: SwatchApply = { onSelect: () => {}, onAltSelect: undefined };

it('says it is pressed by `toggle` and `current` alone', () => {
  // @ts-expect-error the swatch writes `aria-pressed` itself
  const refused = <SwatchButton option={RED} tabStop current={false} apply={APPLY} aria-pressed />;
  expect(refused).toBeDefined();
  render(<SwatchButton option={RED} tabStop current toggle apply={APPLY} />);
  expect(screen.getByRole('button', { name: 'Red' })).toHaveAttribute('aria-pressed', 'true');
});
