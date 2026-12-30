import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { Badge } from '@weasel-js/ui/components/Badge';

afterEach(cleanup);

describe('a badge padded by one var()', () => {
  test('a clickable removable pill acts on a click in the padding the variable gives', async () => {
    const act = vi.fn();
    const { getByTestId } = render(
      <p style={{ '--chip-padding': '4px 24px' } as React.CSSProperties}>
        <Badge data-testid="badge" padding="var(--chip-padding)" onClick={act} onRemove={() => {}}>label</Badge>
      </p>,
    );
    const badge = getByTestId('badge');
    await waitFor(() => expect(badge.style.getPropertyValue('--badge-pad-left')).toBe('24px'));
    const box = badge.getBoundingClientRect();
    await userEvent.click(badge, { position: { x: 20, y: box.height / 2 } });
    expect(act).toHaveBeenCalledTimes(1);
  });

  test('a shield adds its insets to the padding the variable gives, as to the same padding given outright', async () => {
    const { getByTestId } = render(
      <p style={{ '--chip-padding': '2px 12px' } as React.CSSProperties}>
        <Badge data-testid="var" shape="shield" padding="var(--chip-padding)">label</Badge>
        <Badge data-testid="plain" shape="shield" padding="2px 12px">label</Badge>
      </p>,
    );
    const side = (id: string) => {
      const cs = getComputedStyle(getByTestId(id));
      return [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft];
    };
    await waitFor(() => expect(side('var')).toEqual(side('plain')));
    expect(parseFloat(side('plain')[1])).toBeGreaterThan(12);
  });
});

describe('a badge padded by one var() that CSS changes with no render', () => {
  test('follows an ancestor whose inline style changes the variable', async () => {
    const { getByTestId } = render(
      <p data-testid="host" style={{ '--chip-padding': '4px 8px' } as React.CSSProperties}>
        <Badge data-testid="badge" padding="var(--chip-padding)" onClick={() => {}} onRemove={() => {}}>label</Badge>
      </p>,
    );
    const badge = getByTestId('badge');
    await waitFor(() => expect(badge.style.getPropertyValue('--badge-pad-left')).toBe('8px'));
    getByTestId('host').style.setProperty('--chip-padding', '4px 20px');
    await waitFor(() => expect(badge.style.getPropertyValue('--badge-pad-left')).toBe('20px'));
  });

  test('follows a class that changes the variable, through a nested fallback', async () => {
    const sheet = document.createElement('style');
    sheet.textContent = '.roomy { --spacing: 2px 16px; } .tight { --spacing: 2px 5px; }';
    document.head.append(sheet);
    const { getByTestId } = render(
      <p data-testid="host" className="tight">
        <Badge data-testid="badge" padding="var(--chip-padding, var(--spacing))">label</Badge>
      </p>,
    );
    const badge = getByTestId('badge');
    await waitFor(() => expect(badge.style.getPropertyValue('--badge-pad-left')).toBe('5px'));
    getByTestId('host').className = 'roomy';
    await waitFor(() => expect(badge.style.getPropertyValue('--badge-pad-left')).toBe('16px'));
    sheet.remove();
  });
});

describe('a badge padded by a logical axis', () => {
  test('in vertical-rl, its block padding lands on its right and left', async () => {
    const { getByTestId } = render(
      <p style={{ writingMode: 'vertical-rl' }}>
        <Badge data-testid="badge" style={{ paddingBlock: '3px 17px' }}>label</Badge>
      </p>,
    );
    await waitFor(() => expect(getByTestId('badge').style.getPropertyValue('--badge-pad-right')).toBe('3px'));
    expect(getByTestId('badge').style.getPropertyValue('--badge-pad-left')).toBe('17px');
  });

  test('moves its inline padding when an ancestor turns to rtl with no render', async () => {
    const { getByTestId } = render(
      <p data-testid="host">
        <Badge data-testid="badge" style={{ paddingInline: '3px 17px' }}>label</Badge>
      </p>,
    );
    const badge = getByTestId('badge');
    await waitFor(() => expect(badge.style.getPropertyValue('--badge-pad-left')).toBe('3px'));
    getByTestId('host').setAttribute('dir', 'rtl');
    await waitFor(() => expect(badge.style.getPropertyValue('--badge-pad-right')).toBe('3px'));
    expect(badge.style.getPropertyValue('--badge-pad-left')).toBe('17px');
  });
});

describe('a quatrefoil padded by a logical longhand', () => {
  for (const [mode, dir, side] of [
    ['horizontal-tb', 'ltr', 'left'], ['horizontal-tb', 'rtl', 'right'], ['vertical-rl', 'ltr', 'top'], ['sideways-lr', 'ltr', 'bottom'],
  ] as const) {
    test(`${mode} ${dir}: paddingInlineStart pads the ${side} as that side's own padding does, the fitted inset added`, async () => {
      const physical = `padding${side[0]!.toUpperCase()}${side.slice(1)}` as 'paddingLeft';
      const { getByTestId } = render(
        <p style={{ writingMode: mode, direction: dir }}>
          <Badge data-testid="logical" shape="quatrefoil" style={{ paddingInlineStart: 0 }}>label</Badge>
          <Badge data-testid="physical" shape="quatrefoil" style={{ [physical]: 0 }}>label</Badge>
        </p>,
      );
      const pad = (id: string) => getComputedStyle(getByTestId(id)).getPropertyValue(`padding-${side}`);
      await waitFor(() => expect(getByTestId('logical').style.getPropertyValue(`--badge-pad-${side}`)).toBe('0px'));
      await waitFor(() => expect(pad('logical')).toBe(pad('physical')));
      expect(parseFloat(pad('logical'))).toBeGreaterThan(0);
    });
  }
});

test('inherited padding adds shape clearance and stays in the removable label hit area', async () => {
  const click = vi.fn();
  const { getByTestId } = render(
    <div style={{ padding: '4px 24px' }}>
      <Badge data-testid="pill" padding="inherit" onClick={click} onRemove={() => {}}>pill</Badge>
      <Badge data-testid="ribbon" shape="ribbon" padding="inherit">ribbon</Badge>
    </div>,
  );
  const pill = getByTestId('pill');
  const ribbon = getByTestId('ribbon');
  await waitFor(() => expect(pill.style.getPropertyValue('--badge-pad-left')).toBe('24px'));
  expect(parseFloat(getComputedStyle(ribbon).paddingLeft)).toBeGreaterThan(24);
  const box = pill.getBoundingClientRect();
  await userEvent.click(pill, { position: { x: 16, y: box.height / 2 } });
  expect(click).toHaveBeenCalledOnce();
});
