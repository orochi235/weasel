import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { LoupeBubble } from './LoupeBubble';

it('makes what it magnifies inert, so a copied control takes no focus or click', () => {
  const { container } = render(
    <LoupeBubble aim={{ x: 50, y: 50 }} diameter={100}>
      <button type="button">copy</button>
    </LoupeBubble>,
  );
  const bubble = container.querySelector('.lk-loupe') as HTMLElement;
  expect(bubble.hasAttribute('inert')).toBe(true);
});
