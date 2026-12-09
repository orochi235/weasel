import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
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

  test('keeps its own content layout inside a plain badge', () => {
    const { getByTestId } = render(
      <p>
        <Badge data-testid="alone" shape="square" onRemove={() => {}}>b</Badge>
        <Badge shape="plain">a <Badge data-testid="inner" shape="square" onRemove={() => {}}>b</Badge></Badge>
      </p>,
    );
    const display = (id: string) => getComputedStyle(getByTestId(id).lastElementChild!).display;
    expect(display('inner')).toBe(display('alone'));
  });

  test('keeps a removable pill\'s label in flow inside a square badge', () => {
    const { getByRole } = render(
      <Badge shape="square">a <Badge onClick={() => {}} onRemove={() => {}}>b</Badge></Badge>,
    );
    expect(getComputedStyle(getByRole('button', { name: 'b' }), '::after').position).toBe('static');
  });

  test('hovering its action leaves the outer badge\'s edge as it was', async () => {
    const { getByTestId, getByRole } = render(
      <Badge data-testid="outer" shape="pill" grade="info">a <Badge onClick={() => {}} onRemove={() => {}}>b</Badge></Badge>,
    );
    const outer = getByTestId('outer');
    const rest = getComputedStyle(outer).borderColor;
    await userEvent.hover(getByRole('button', { name: 'b' }));
    expect(getComputedStyle(outer).borderColor).toBe(rest);
  });
});
