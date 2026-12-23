import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { TileStacks } from '@weasel-js/ui/components/IsoTile';

afterEach(cleanup);

test.each([
  ['ltr', 'three left'],
  ['rtl', 'three left'],
  ['ltr', 'بقي ثلاثة'],
  ['rtl', 'بقي ثلاثة'],
])('in a %s page, the trailing label "%s" sits in the room past the last column', (dir, trailing) => {
  const { container } = render(
    <div dir={dir}><TileStacks aria-label="stacks" columns={[[{ key: 'a' }], [{ key: 'b' }]]} trailing={trailing} /></div>,
  );
  const label = [...container.querySelectorAll('text')].find((t) => t.textContent === trailing)!;
  const box = label.getBBox();
  expect(box.x).toBeGreaterThanOrEqual(2 * 38);
  expect(box.x + box.width).toBeLessThanOrEqual(container.querySelector('svg')!.viewBox.baseVal.width);
});
