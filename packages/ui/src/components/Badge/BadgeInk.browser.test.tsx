import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, render } from '@testing-library/react';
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
