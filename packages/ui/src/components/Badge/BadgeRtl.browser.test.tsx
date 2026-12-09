import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { Badge } from '@weasel-js/ui/components/Badge';

afterEach(cleanup);

describe('a removable badge with an action, right to left', () => {
  for (const shape of ['pill', 'plain'] as const) {
    test(`${shape}: the label takes the padding it starts after`, () => {
      const { getByTestId, getByRole } = render(
        <p dir="rtl">
          <Badge data-testid="badge" shape={shape} padding="1px 24px 1px 4px" onClick={() => {}} onRemove={() => {}}>label</Badge>
        </p>,
      );
      const box = getByTestId('badge').getBoundingClientRect();
      const target = getByRole('button', { name: 'label' });
      const el = document.elementFromPoint(Math.floor(box.right) - 4, (box.top + box.bottom) / 2);
      expect(el === target || target.contains(el)).toBe(true);
    });
  }
});
