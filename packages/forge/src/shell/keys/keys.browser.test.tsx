import './keys.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

afterEach(cleanup);

test('a row of many chips wraps them inside a narrow panel', () => {
  const { container } = render(
    <ul className="fg-keys__list" style={{ width: 160 }}>
      <li className="fg-keys__row">
        <span className="fg-keys__label">Add lens</span>
        <span className="fg-keys__chips">
          {['Loupe ▸ L', 'Loupe ▸ Shift+L', 'Loupe ▸ Alt+L', 'Wheel'].map((chip) => (
            <kbd key={chip} className="fg-keys__chip">{chip}</kbd>
          ))}
        </span>
      </li>
    </ul>,
  );
  const row = container.querySelector('.fg-keys__row')!.getBoundingClientRect();
  for (const part of container.querySelectorAll('.fg-keys__label, .fg-keys__chip')) {
    expect(part.getBoundingClientRect().right).toBeLessThanOrEqual(row.right + 0.5);
  }
});
