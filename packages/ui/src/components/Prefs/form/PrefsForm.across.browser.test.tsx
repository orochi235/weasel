import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { PrefsForm } from '@weasel-js/ui/components/Prefs';

// Whether a control sits beside its label or under it is the browser's flex wrapping to decide. The label is
// short and the pane narrow so the answer does not turn on which font the machine has.

beforeAll(() => page.viewport(1000, 600));
afterEach(cleanup);

const SCHEMA: PrefGroup = {
  name: 'Preferences',
  children: {
    canvas: {
      name: 'Canvas',
      children: {
        rulers: { kind: 'boolean', name: 'On', description: 'Along the top and left.', default: false },
        unit: { kind: 'string', name: 'Unit', description: '', default: 'px' },
      },
    },
  },
};

it('keeps a checkbox on its label\'s line, two across, where a wider control would wrap', async () => {
  const { container } = render(
    <div style={{ width: 652, height: 400, display: 'flex' }}>
      <PrefsForm schema={SCHEMA} onChange={() => {}} layout="rail" rowsAcross={2} />
    </div>,
  );
  await document.fonts.ready;
  const row = container.querySelector('[data-pref-path="canvas.rulers"]')!;
  const label = [...row.querySelectorAll('span')].find((el) => el.textContent?.includes('On'))!;
  const box = row.querySelector('input[type="checkbox"]')!;
  expect(box.getBoundingClientRect().top).toBeLessThan(label.getBoundingClientRect().bottom);
});

it.each(['rail', 'list'] as const)('wraps a label wider than its column in %s layout', async (layout) => {
  const name = 'Snap tolerance in screen pixels for neighboring handles and control points';
  const schema: PrefGroup = { name: 'Preferences', children: { canvas: {
    name: 'Canvas', children: {
      snap: { kind: 'boolean', name, description: '', default: false },
      units: { kind: 'string', name: 'Units', description: '', default: 'px' },
    },
  } } };
  const { container } = render(
    <div style={{ width: 535, height: 400, display: 'flex' }}>
      <PrefsForm schema={schema} onChange={() => {}} layout={layout} rowsAcross={2} />
    </div>,
  );
  await document.fonts.ready;
  const row = container.querySelector('[data-pref-path="canvas.snap"]')!;
  const label = [...row.querySelectorAll('span')].find((element) => element.textContent === name)!;
  expect(label.getBoundingClientRect().right).toBeLessThanOrEqual(row.getBoundingClientRect().right + 1);
});
