import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { cssColorLiteral } from '@weasel-js/paint';
import { Badge } from './Badge';

afterEach(cleanup);

it.each([cssColorLiteral('#c8a65780'), { ref: 'accent' }])('keeps every metal body stop opaque on an outline badge (%o)', async (accent) => {
  const { container } = render(
    <Badge base="rounded-rect" variant="outline" effects={[{ type: 'metal', params: { accent } }]}>Brass</Badge>,
  );
  container.style.setProperty('--wzl-accent', '#c8a65780');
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
      const rgba = paint.getImageData(0, 0, 1, 1).data;
      expect(rgba[0]).toBeGreaterThan(0);
      expect(rgba[3]).toBe(255);
    }
  });
});
