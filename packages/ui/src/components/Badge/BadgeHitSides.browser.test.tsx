import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, render, waitFor } from '@testing-library/react';
import type { CSSProperties } from 'react';
import { afterEach, describe, expect, test } from 'vitest';
import { Badge } from '@weasel-js/ui/components/Badge';
import s from './BadgeHitSides.browser.test.module.css';

afterEach(cleanup);

/** Renders a clickable removable pill in `wrap`'s style and answers whether a point in the badge's box, given as
 *  fractions of its width and height or as px in from an edge, lands on its label. */
function pill(wrap: CSSProperties, props: { padding?: string; style?: CSSProperties; dir?: 'rtl' }) {
  const view = render(
    <p style={wrap} dir={props.dir}>
      <Badge data-testid="badge" padding={props.padding} style={props.style} onClick={() => {}} onRemove={() => {}}>label</Badge>
    </p>,
  );
  const badge = view.getByTestId('badge');
  const target = view.getByRole('button', { name: 'label' });
  const hits = (x: (b: DOMRect) => number, y: (b: DOMRect) => number) => {
    const box = badge.getBoundingClientRect();
    const el = document.elementFromPoint(x(box), y(box));
    return el === target || target.contains(el);
  };
  return { badge, hits };
}

const mid = (b: DOMRect) => (b.left + b.right) / 2;
const midY = (b: DOMRect) => (b.top + b.bottom) / 2;
const at = (f: number) => (b: DOMRect) => b.top + f * b.height;

describe("a split pill's label reaches over the padding of every side but the remove control's", () => {
  test('vertical-rl: inline start is the top, block start the right, block end the left', async () => {
    const { hits } = pill({ writingMode: 'vertical-rl' }, { padding: '2px 12px 6px 18px' });
    await waitFor(() => expect(hits((b) => b.right - 6, at(0.25))).toBe(true));
    expect(hits((b) => b.left + 9, at(0.25))).toBe(true);
    expect(hits(mid, (b) => b.top + 1)).toBe(true);
  });

  test('sideways-lr: inline start is the bottom, block start the left', async () => {
    const { hits } = pill({ writingMode: 'sideways-lr' }, { padding: '2px 12px 14px 18px' });
    await waitFor(() => expect(hits((b) => b.left + 9, at(0.75))).toBe(true));
    expect(hits((b) => b.right - 6, at(0.75))).toBe(true);
    expect(hits(mid, (b) => b.bottom - 7)).toBe(true);
  });

  test('CSS direction rtl, with no dir attribute: inline start is the right', async () => {
    const { hits } = pill({ direction: 'rtl' }, { padding: '2px 24px 2px 6px' });
    await waitFor(() => expect(hits((b) => b.right - 12, midY)).toBe(true));
  });

  test('rtl and vertical-rl at once: inline start is the bottom', async () => {
    const { hits } = pill({ writingMode: 'vertical-rl' }, { padding: '2px 12px 20px 18px', dir: 'rtl' });
    await waitFor(() => expect(hits(mid, (b) => b.bottom - 10)).toBe(true));
    expect(hits((b) => b.right - 6, at(0.75))).toBe(true);
  });

  for (const dir of [undefined, 'rtl'] as const) {
    test(`a two-value paddingInline, ${dir ?? 'ltr'}: the start part is the label's`, async () => {
      const { badge, hits } = pill({}, { style: { paddingInline: '24px 32px' }, dir });
      const startSide = dir === 'rtl' ? 'right' : 'left';
      await waitFor(() => expect(badge.style.getPropertyValue(`--badge-pad-${startSide}`)).toBe('24px'));
      expect(hits((b) => (dir === 'rtl' ? b.right - 12 : b.left + 12), midY)).toBe(true);
    });

    test(`a paddingInlineStart longhand, ${dir ?? 'ltr'}: it lands on the start side and the label reaches over it`, async () => {
      const { badge, hits } = pill({}, { style: { paddingInlineStart: '24px' }, dir });
      const startSide = dir === 'rtl' ? 'right' : 'left';
      await waitFor(() => expect(badge.style.getPropertyValue(`--badge-pad-${startSide}`)).toBe('24px'));
      expect(hits((b) => (dir === 'rtl' ? b.right - 12 : b.left + 12), midY)).toBe(true);
    });
  }

  test('vertical-rl: a paddingBlockStart longhand lands on the right', async () => {
    const { badge, hits } = pill({ writingMode: 'vertical-rl' }, { style: { paddingBlockStart: '18px' } });
    await waitFor(() => expect(badge.style.getPropertyValue('--badge-pad-right')).toBe('18px'));
    expect(hits((b) => b.right - 9, at(0.25))).toBe(true);
  });
});

describe('a break set by a class', () => {
  test('marks the badge cloned, so its label closes each fragment', async () => {
    const { getByTestId } = render(
      <Badge data-testid="badge" className={s.clone} onClick={() => {}} onRemove={() => {}}>label</Badge>,
    );
    await waitFor(() => expect(getByTestId('badge').dataset.break).toBe('clone'));
  });
});
