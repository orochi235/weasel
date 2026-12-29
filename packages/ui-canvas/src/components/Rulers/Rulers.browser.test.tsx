import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { createRulers } from '@weasel-js/guides';
import { IMPERIAL_INCHES } from '@weasel-js/quantity';
import { Rulers } from './Rulers';

afterEach(cleanup);

test('keeps split ruler units inside the physical corner in right-to-left workspaces', () => {
  const rulers = createRulers({
    guides: { addGuide: () => {}, removeGuide: () => {}, getGuides: () => [] },
    root: { system: IMPERIAL_INCHES },
    majorPx: 140,
  });
  rulers.follow({ x: 0, y: 0, scale: { x: 10, y: 200 } }, { width: 400, height: 300 });
  const { container } = render(
    <div dir="rtl" style={{ position: 'relative', width: 400, height: 300 }}>
      <Rulers rulers={rulers} />
    </div>,
  );
  const corner = container.querySelectorAll('svg')[2]!;
  const units = [...corner.querySelectorAll('text')];
  expect(units).toHaveLength(2);
  for (const unit of units) {
    const label = unit.getBBox();
    expect(label.x).toBeGreaterThanOrEqual(0);
    expect(label.x + label.width).toBeLessThanOrEqual(rulers.size);
  }
});
