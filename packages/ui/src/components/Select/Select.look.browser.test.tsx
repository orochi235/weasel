import '@weasel-js/theme/tokens.css';
import type { CSSProperties } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { Select } from '@weasel-js/ui/components/Select';
import s from './Select.module.css';

afterEach(cleanup);

const OPTIONS = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];
const triggerIn = (root: Element) => root.querySelector<HTMLElement>(`.${s.trigger}`)!;

test("a bare select draws no bevel at rest under a theme that bevels its fields", () => {
  const { container } = render(
    <div style={{ '--wzl-bevel-sunken': 'inset 1px 1px 0 rgb(0, 0, 0)' } as CSSProperties}>
      <Select aria-label="Boxed" options={OPTIONS} defaultSelectedKey="a" />
      <Select aria-label="Bare" variant="bare" options={OPTIONS} defaultSelectedKey="a" />
    </div>,
  );
  const [boxed, bare] = container.querySelectorAll<HTMLElement>(`.${s.trigger}`);
  expect(getComputedStyle(boxed).boxShadow).not.toBe('none');
  expect(getComputedStyle(bare).boxShadow).toBe('none');
});

test('a select set to `--wzl-select-shadow: none` draws no bevel at rest', () => {
  const { container } = render(
    <div style={{ '--wzl-bevel-sunken': 'inset 1px 1px 0 rgb(0, 0, 0)', '--wzl-select-shadow': 'none' } as CSSProperties}>
      <Select aria-label="Hooked" options={OPTIONS} defaultSelectedKey="a" />
    </div>,
  );
  expect(getComputedStyle(triggerIn(container)).boxShadow).toBe('none');
});

test("a fit select whose chevron the hook hides is as wide as one drawn with no indicator", () => {
  const { container } = render(
    <div style={{ '--wzl-select-chevron': 'none' } as CSSProperties}>
      <Select aria-label="Hooked" width="fit" options={OPTIONS} defaultSelectedKey="a" />
      <Select aria-label="Plain" width="fit" indicator="none" options={OPTIONS} defaultSelectedKey="a" />
    </div>,
  );
  const [hooked, plain] = [...container.querySelectorAll<HTMLElement>(`.${s.trigger}`)].map((t) => t.getBoundingClientRect().width);
  expect(hooked).toBeCloseTo(plain, 0);
});

test("a bare select's focus ring follows the `--wzl-select-focus-*` hooks", async () => {
  const { container } = render(
    <div style={{ '--wzl-select-focus-outline': '3px dotted rgb(255, 0, 0)' } as CSSProperties}>
      <Select aria-label="Bare" variant="bare" options={OPTIONS} defaultSelectedKey="a" />
    </div>,
  );
  await act(() => userEvent.tab());
  const trigger = triggerIn(container);
  expect(trigger).toHaveAttribute('data-focus-visible');
  expect(getComputedStyle(trigger).outlineStyle).toBe('dotted');
  expect(getComputedStyle(trigger).boxShadow).toBe('none');
});

test("a right-to-left trigger keeps the value's wider inset on the value's side", () => {
  const { container } = render(
    <>
      <div><Select aria-label="Ltr" options={OPTIONS} defaultSelectedKey="a" /></div>
      <div dir="rtl"><Select aria-label="Rtl" options={OPTIONS} defaultSelectedKey="a" /></div>
    </>,
  );
  const [ltr, rtl] = [...container.querySelectorAll<HTMLElement>(`.${s.trigger}`)].map((t) => getComputedStyle(t));
  expect(parseFloat(ltr.paddingLeft)).toBeGreaterThan(parseFloat(ltr.paddingRight));
  expect(rtl.paddingRight).toBe(ltr.paddingLeft);
  expect(rtl.paddingLeft).toBe(ltr.paddingRight);
});
