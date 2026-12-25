import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { Badge } from '@weasel-js/ui/components/Badge';

afterEach(cleanup);

/** Points along a path, in client px, close enough together that none can step over a corner of the content. */
function outline(path: SVGPathElement): DOMPoint[] {
  const toClient = path.getScreenCTM()!;
  const total = path.getTotalLength();
  const points: DOMPoint[] = [];
  for (let i = 0; i < 4000; i++) points.push(path.getPointAtLength((i / 4000) * total).matrixTransform(toClient));
  return points;
}

/** Waits for `badge`'s outline and expects none of it inside its content's box, nor the content reaching past it. */
async function holdsContent(badge: HTMLElement) {
  const content = badge.lastElementChild!;
  await waitFor(() => {
    const path = badge.querySelector<SVGPathElement>('.badge-stroke');
    if (!path) throw new Error('no outline yet');
    const box = content.getBoundingClientRect();
    const pts = outline(path);
    const inside = pts.filter((p) => p.x > box.left + 0.25 && p.x < box.right - 0.25 && p.y > box.top + 0.25 && p.y < box.bottom - 0.25);
    expect(inside.length, `${inside.length} outline points inside the content`).toBe(0);
    // The outline also has to surround the content, not only miss it.
    const ys = pts.filter((p) => Math.abs(p.x - (box.left + box.right) / 2) < 1).map((p) => p.y);
    expect(Math.min(...ys), 'the outline above the content').toBeLessThanOrEqual(box.top + 0.25);
    expect(Math.max(...ys), 'the outline below the content').toBeGreaterThanOrEqual(box.bottom - 0.25);
  });
}

// A shape that draws its own outline and dips inside its box by a share of it fits its label as a base does.
describe('a shape with its own outline holds its content inside it', () => {
  test('a receipt with deep tears and a long label', async () => {
    const { container } = render(
      <p><Badge shape="receipt" variant="solid" shapeParams={{ tearDepth: 12 }}>a considerably longer receipt label</Badge></p>,
    );
    await holdsContent(container.querySelector<HTMLElement>('[data-variant]')!);
  });

  for (const size of ['xs', 'sm', 'md'] as const) {
    for (const padding of [undefined, 0]) {
      test(`wood ${size}${padding === undefined ? '' : `, padding ${padding}`}`, async () => {
        const { container } = render(
          <p><Badge shape="wood" variant="solid" size={size} padding={padding}>Plank</Badge></p>,
        );
        await holdsContent(container.querySelector<HTMLElement>('[data-variant]')!);
      });
    }
  }
});
