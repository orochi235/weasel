import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Bar } from '@weasel-js/ui/components/Bar';

// Whether a strip gives way to its host is layout, which jsdom does not do.

afterEach(cleanup);

const hosts = { flex: 'flex', block: 'block' } as const;
const cases = ([true, 'band'] as const).flatMap((framed) =>
  (['horizontal', 'vertical'] as const).flatMap((orientation) =>
    (Object.keys(hosts) as (keyof typeof hosts)[]).map((host) => ({ frame: framed === true ? 'framed' : 'band', framed, orientation, host }))));

it.each(cases)('scrolls a $orientation $frame strip to its last control in a $host host', ({ framed, orientation, host }) => {
  const down = orientation === 'vertical';
  render(
    <div data-testid="host" style={{ display: hosts[host], flexDirection: down ? 'column' : 'row', width: 120, height: 120, overflow: 'hidden' }}>
      <Bar framed={framed} orientation={orientation} label="Tools">
        {Array.from({ length: 12 }, (_, i) => <button key={`b${i}`} type="button" style={{ width: 24, height: 24, padding: 0 }}>{i}</button>)}
      </Bar>
    </div>,
  );
  const bar = screen.getByRole('toolbar');
  bar.scrollTo(down ? { top: 9999 } : { left: 9999 });
  const last = screen.getByRole('button', { name: '11' }).getBoundingClientRect();
  const room = screen.getByTestId('host').getBoundingClientRect();
  expect(screen.getByTestId('host').scrollLeft + screen.getByTestId('host').scrollTop).toBe(0);
  expect(down ? last.bottom : last.right).toBeLessThanOrEqual((down ? room.bottom : room.right) + 0.5);
  expect(down ? last.top : last.left).toBeGreaterThanOrEqual(down ? room.top : room.left);
});
