import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { ActionButton, FormScope } from '@weasel-js/ui/components/ActionButton';
import { ActionSettingsPopover } from '@weasel-js/ui/components/ActionSettings';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(cleanup);

const settings = { schema: { name: 'Snap', children: {} }, values: {}, mixed: new Set<string>(), onChange: () => {} };
const LONG = 'Alle ausgewählten Ebenen auf die Zeichenfläche zuschneiden';

test('a row button fills its row with settings or without, and wraps a label wider than it', () => {
  renderWithIcons(
    <div data-testid="panel" style={{ width: 160 }}>
      <FormScope form="row">
        <ActionButton label="Short" onPress={() => {}} />
        <ActionButton label={LONG} onPress={() => {}} />
        <ActionSettingsPopover label="Snap" settings={settings} />
      </FormScope>
    </div>,
  );
  const [short, long, snap] = ['Short', LONG, 'Snap'].map((name) => screen.getByRole('button', { name }));
  for (const button of [short!, long!, snap!]) {
    expect(button.getBoundingClientRect().width).toBeCloseTo(160, 0);
    expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
    expect(button.scrollHeight).toBeLessThanOrEqual(button.clientHeight);
  }
  expect(snap!.getBoundingClientRect().height).toBe(short!.getBoundingClientRect().height);
  expect(long!.getBoundingClientRect().height).toBeGreaterThan(short!.getBoundingClientRect().height);
});

test('a bar cell with settings stays as wide as its button', () => {
  renderWithIcons(<div style={{ width: 160 }}><ActionSettingsPopover label="Snap" settings={settings} /></div>);
  expect(screen.getByRole('button', { name: 'Snap' }).getBoundingClientRect().width).toBeLessThan(100);
});
