import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { Badge } from '@weasel-js/ui/components/Badge';

// A badge can sit in another's label. What the outer one sets for itself must stop at the inner one's root.

afterEach(cleanup);

const look = (el: Element) => {
  const st = getComputedStyle(el);
  return { font: st.fontSize, padding: st.padding, gap: st.gap };
};

describe('a badge inside another badge\'s label', () => {
  test('takes its own size, not the outer badge\'s', () => {
    const { getByTestId } = render(
      <p>
        <Badge data-testid="alone">b</Badge>
        <Badge size="xs" shape="square" padding="9px 13px">
          a <Badge data-testid="inner">b</Badge>
        </Badge>
      </p>,
    );
    expect(look(getByTestId('inner'))).toEqual(look(getByTestId('alone')));
  });
});
