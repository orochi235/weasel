import '@weasel-js/theme/tokens.css';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { TokenPanel } from './TokenPanel';

// Which grid row a scale's name lands in is a layout question, so only a real browser can answer it.

afterEach(cleanup);

test('a scale keeps its name on the reset’s row once a step is overridden', () => {
  renderWithIcons(
    <TokenPanel
      tokens={[
        { name: '--s-sm', type: 'dimension', group: 's', value: '8px' },
        { name: '--s-md', type: 'dimension', group: 's', value: '16px', overridden: true },
        { name: '--s-lg', type: 'dimension', group: 's', value: '32px' },
      ]}
      onChange={() => {}}
    />,
  );
  const scale = within(screen.getByRole('group', { name: 's' }));
  const name = scale.getByTitle('s').getBoundingClientRect();
  const reset = scale.getByRole('button', { name: 'Reset s' }).getBoundingClientRect();
  expect(Math.abs(name.top + name.height / 2 - (reset.top + reset.height / 2))).toBeLessThan(2);
});

test('a long scale name ellipsizes before the reset rather than running under it', () => {
  const group = 'a-scale-name-far-too-long-for-the-rail-to-hold';
  renderWithIcons(
    <TokenPanel
      tokens={['sm', 'md', 'lg'].map((step, i) => ({
        name: `--${group}-${step}`,
        type: 'dimension',
        group,
        value: `${8 << i}px`,
        overridden: step === 'md',
      }))}
      onChange={() => {}}
    />,
  );
  const scale = within(screen.getByRole('group', { name: group }));
  const nameEl = scale.getByTitle(group);
  const textEnd = nameEl.getBoundingClientRect().right - parseFloat(getComputedStyle(nameEl).paddingInlineEnd);
  expect(textEnd).toBeLessThanOrEqual(scale.getByRole('button', { name: `Reset ${group}` }).getBoundingClientRect().left + 0.5);
});

test('a scale draws its thumbs as dots centered on the track', () => {
  renderWithIcons(
    <TokenPanel tokens={[8, 16, 32].map((n) => ({ name: `--s-${n}`, type: 'dimension', group: 's', value: `${n}px` }))} onChange={() => {}} />,
  );
  const thumb = screen.getByRole('slider', { name: '--s-16' });
  const box = thumb.getBoundingClientRect();
  const track = thumb.closest('[data-slider-track]')!.getBoundingClientRect();
  const size = parseFloat(getComputedStyle(thumb).getPropertyValue('--wzl-slider-thumb-size'));
  expect([box.width, box.height]).toEqual([size, size]);
  expect(getComputedStyle(thumb).borderRadius).toBe('50%');
  expect(box.top + box.height / 2).toBeCloseTo(track.top + track.height / 2, 1);
});

test.each([
  ['one unit', ['8px', '16px', '32px', '120px', '64px', '96px']],
  ['mixed units', ['8px', '1rem', '32px', '120px', '64px', '96px']],
])('an overridden step shows all its digits, its field no wider or narrower for its reset: %s', (_, values) => {
  const panel = (overridden: boolean) => (
    <div style={{ width: 300 }}>
      <TokenPanel tokens={values.map((value, i) => ({ name: `--s-${i}`, type: 'dimension', group: 's', value, overridden: overridden && i === 3 }))} onChange={() => {}} />
    </div>
  );
  const { rerender } = renderWithIcons(panel(false));
  const input = () => screen.getByRole<HTMLInputElement>('textbox', { name: '--s-3 value' });
  const before = input().getBoundingClientRect();
  rerender(panel(true));
  const after = input().getBoundingClientRect();
  screen.getByRole('button', { name: 'Reset --s-3' });
  expect(input().value).toBe('120');
  expect(input().scrollWidth).toBeLessThanOrEqual(input().clientWidth);
  expect(after.left).toBeCloseTo(before.left, 1);
  expect(after.width).toBeCloseTo(before.width, 1);
});

test('a token overridden to an empty value draws its name as overridden', () => {
  renderWithIcons(
    <TokenPanel
      tokens={[
        { name: '--gap', type: 'string', group: 'gap', value: '', overridden: true },
        { name: '--pad', type: 'string', group: 'pad', value: 'auto', overridden: true },
      ]}
      onChange={() => {}}
    />,
  );
  const color = (name: string) => getComputedStyle(within(screen.getByRole('group', { name })).getByTitle(name)).color;
  expect(color('--gap')).toBe(color('--pad'));
});
