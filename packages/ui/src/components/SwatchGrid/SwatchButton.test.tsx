import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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

it('disabled, runs none of its caller\'s press handlers', () => {
  const pressed = vi.fn();
  const apply = { onSelect: pressed, onAltSelect: pressed };
  render(
    <SwatchButton option={{ ...RED, disabled: true, disabledReason: 'Taken' }} tabStop current={false} apply={apply}
      onClick={pressed} onContextMenu={pressed} onPointerDown={pressed} onClickCapture={pressed} onContextMenuCapture={pressed} />,
  );
  const button = screen.getByRole('button', { name: 'Red' });
  fireEvent.pointerDown(button);
  fireEvent.click(button);
  expect(fireEvent.contextMenu(button)).toBe(false);
  expect(pressed).not.toHaveBeenCalled();
});
