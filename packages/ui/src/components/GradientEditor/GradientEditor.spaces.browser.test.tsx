import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, render, screen } from '@testing-library/react';
import type { GradientPaint } from '@weasel-js/paint';
import { GradientEditor } from '@weasel-js/ui/components/GradientEditor';
import { afterEach, beforeAll, expect, test } from 'vitest';

beforeAll(() => document.fonts.load('16px Oswald'));
afterEach(cleanup);

const PAINT: GradientPaint = {
  kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, units: 'bounds',
  stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }],
};

test('every blend space fits a panel, its name whole', async () => {
  // Sized by its border, as every app resets it.
  render(<div data-testid="panel" style={{ width: 260 }}><style>{'* { box-sizing: border-box }'}</style><GradientEditor value={PAINT} onChange={() => {}} /></div>);
  await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  const bar = screen.getByRole('radiogroup', { name: 'Blend space' });
  expect(bar.getBoundingClientRect().right).toBeLessThanOrEqual(screen.getByTestId('panel').getBoundingClientRect().right + 0.5);
  expect(bar.textContent).not.toContain('Linear sRGB');
  for (const radio of bar.querySelectorAll('[role="radio"]')) expect(radio.scrollWidth, radio.textContent ?? '').toBeLessThanOrEqual(radio.clientWidth);
});
