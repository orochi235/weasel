import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { RowScope } from '../Properties/rowScope';
import { renderWithIcons } from '../../testing/withIcons';
import { LabeledRow } from './LabeledRow';

afterEach(cleanup);

test('a label one long word wide breaks inside its column, beside its hidden badge and reset, not over the controls', () => {
  renderWithIcons(
    <div lang="de" style={{ width: 240 }}>
      <RowScope onReset={() => {}}>
        <LabeledRow label="Hintergrundfarbe" marked attrs={{}}>
          <input aria-label="value" style={{ width: '100%' }} />
        </LabeledRow>
      </RowScope>
    </div>,
  );
  const label = screen.getByText('Hintergrundfarbe');
  const controls = label.nextElementSibling!;
  expect(screen.getByText('hidden')).toBeTruthy();
  expect(screen.getByRole('button', { name: /reset/i })).toBeTruthy();
  expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
  const range = document.createRange();
  range.selectNodeContents(label);
  for (const rect of range.getClientRects()) expect(rect.right).toBeLessThanOrEqual(controls.getBoundingClientRect().left + 0.5);
});
