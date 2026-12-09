import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, render } from '@testing-library/react';
import { cssColorLiteral } from '@weasel-js/paint';
import { contrastOver, parseComputedColor } from '@weasel-js/theme/testing/computedColor';
import { afterEach, describe, expect, test } from 'vitest';
import { Badge } from '@weasel-js/ui/components/Badge';

afterEach(cleanup);

describe.each(['light', 'dark'] as const)('a solid badge in %s mode', (mode) => {
  test('draws its remove control in its label\'s ink', () => {
    const { getByTestId, getByRole } = render(
      <div data-wzl-mode={mode}>
        <p style={{ color: 'var(--wzl-fg)' }}>
          <Badge data-testid="badge" emphasis="low" variant="solid" onRemove={() => {}}>tag</Badge>
        </p>
      </div>,
    );
    const content = getByTestId('badge').lastElementChild!;
    expect(getComputedStyle(getByRole('button', { name: 'Remove' })).color).toBe(getComputedStyle(content).color);
  });
});

test('a solid badge on a fill just under the old flip takes the ink that reads better there', () => {
  const { getByTestId } = render(<Badge data-testid="badge" variant="solid" tint={cssColorLiteral('oklch(64% 0 0)')}>tag</Badge>);
  const badge = getByTestId('badge');
  const ink = parseComputedColor(getComputedStyle(badge.lastElementChild!).color);
  const fill = parseComputedColor(getComputedStyle(badge).backgroundColor);
  expect(contrastOver(ink, fill)).toBeGreaterThanOrEqual(4.5);
});

test('a plaque badge\'s label carries its embossed shadow', () => {
  const { getByTestId } = render(<Badge data-testid="badge" shape="plaque">Title</Badge>);
  expect(getComputedStyle(getByTestId('badge').lastElementChild!).textShadow).not.toBe('none');
});
