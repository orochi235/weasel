import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, render, waitFor } from '@testing-library/react';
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

test.each(['oklch(64% 0 0)', 'oklch(0.57942 0 0)', 'rgb(255, 0, 0)'])(
  'a solid badge on %s takes the ink that reads better there', (color) => {
  const { getByTestId } = render(<Badge data-testid="badge" variant="solid" tint={cssColorLiteral(color)}>tag</Badge>);
  const badge = getByTestId('badge');
  const ink = parseComputedColor(getComputedStyle(badge.lastElementChild!).color);
  const fill = parseComputedColor(getComputedStyle(badge).backgroundColor);
  expect(contrastOver(ink, fill)).toBeGreaterThanOrEqual(4.5);
});

test('a plaque badge\'s label carries its embossed shadow', () => {
  const { getByTestId } = render(<Badge data-testid="badge" shape="plaque">Title</Badge>);
  expect(getComputedStyle(getByTestId('badge').lastElementChild!).textShadow).not.toBe('none');
});

describe.each(['shape', 'effect'] as const)('wood grain drawn by a %s', (by) => {
  const badge = (variant: 'solid' | 'outline') => (by === 'shape'
    ? <Badge data-testid="badge" shape="wood" variant={variant}>oak</Badge>
    : <Badge data-testid="badge" base="rounded-rect" effects={[{ type: 'woodgrain' }]} variant={variant}>oak</Badge>);

  test('on a solid fill takes a color apart from the fill', async () => {
    const { getByTestId } = render(badge('solid'));
    const root = getByTestId('badge');
    await waitFor(() => expect(root.querySelector('.badge-grain')).not.toBeNull());
    const grain = root.querySelector('.badge-grain');
    const fill = root.querySelector('.badge-fill') ?? root;
    const fillColor = fill === root ? getComputedStyle(root).backgroundColor : getComputedStyle(fill).fill;
    expect(getComputedStyle(grain!).stroke).not.toBe(fillColor);
  });

  // The woodgrain effect draws only on a filled badge.
  test.skipIf(by === 'effect')('on an outline badge takes the edge color', async () => {
    const { getByTestId } = render(badge('outline'));
    const root = getByTestId('badge');
    await waitFor(() => expect(root.querySelector('.badge-grain')).not.toBeNull());
    const edge = root.querySelector('.badge-stroke');
    expect(getComputedStyle(root.querySelector('.badge-grain')!).stroke).toBe(getComputedStyle(edge!).stroke);
  });
});
