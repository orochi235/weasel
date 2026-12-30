import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { cssColorLiteral } from '@weasel-js/paint';
import { Badge } from './Badge';

afterEach(cleanup);

it('keeps every metal body stop opaque on an outline badge', async () => {
  const { container } = render(
    <Badge variant="outline" effects={[{ type: 'metal', params: { accent: cssColorLiteral('#c8a65780') } }]}>Brass</Badge>,
  );
  await waitFor(() => {
    const stops = [...container.querySelectorAll('linearGradient')].find((gradient) => gradient.children.length === 5)?.children;
    expect(stops).toHaveLength(5);
    const canvas = document.createElement('canvas');
    const paint = canvas.getContext('2d')!;
    for (const stop of stops!) {
      paint.clearRect(0, 0, 1, 1);
      paint.fillStyle = 'transparent';
      paint.fillStyle = getComputedStyle(stop).stopColor;
      paint.fillRect(0, 0, 1, 1);
      expect(paint.getImageData(0, 0, 1, 1).data[3]).toBe(255);
    }
  });
});
