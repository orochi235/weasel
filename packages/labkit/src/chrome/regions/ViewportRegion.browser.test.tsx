import '@weasel-js/theme/tokens.css';
import '../../styles.less';
import './ViewportRegion.browser.test.less';
import { cleanup, render } from '@testing-library/react';
import { ViewportRegion } from '@weasel-js/labkit/chrome';
import { ZoomControl } from '@weasel-js/ui/components/ZoomControl';
import { afterEach, expect, test } from 'vitest';
import type { TrialChromeContext, TrialContribution } from '../types';

// Whether a rendered control shrinks to the cluster or runs out past it is
// layout, which only a real browser has.

afterEach(cleanup);

const ctx = { zoom: 1, setZoom: () => {} } as unknown as TrialChromeContext;

const contributions: TrialContribution[] = [
  {
    id: 'zoom-control',
    region: 'viewport',
    render: (c) => (
      <ZoomControl
        className="lk-test-zoom"
        zoom={c.zoom ?? 1}
        onZoomInput={c.setZoom}
        onZoomChange={c.setZoom}
      />
    ),
  },
];

test.each([
  ['a narrow well', 'lk-viewport-test-well'],
  [
    'a well too narrow for the slider beside its field',
    'lk-viewport-test-well lk-viewport-test-well--narrow',
  ],
])('a zoom control stays inside the cluster in %s', (_, well) => {
  const { container } = render(
    <div className="lk-root">
      <div className={well}>
        <ViewportRegion contributions={contributions} ctx={ctx} />
      </div>
    </div>,
  );
  const cluster = container.querySelector('.lk-viewport-controls')?.getBoundingClientRect();
  const zoom = container.querySelector('.lk-test-zoom');
  if (!cluster || !zoom) throw new Error('nothing rendered');
  for (const el of [zoom, ...zoom.children]) {
    const box = el.getBoundingClientRect();
    if (box.width === 0) continue;
    expect(box.left).toBeGreaterThanOrEqual(cluster.left - 0.5);
    expect(box.right).toBeLessThanOrEqual(cluster.right + 0.5);
  }
});
