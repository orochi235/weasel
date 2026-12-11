import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEMOS } from '../registry';
import { WeaselDemos } from '../WeaselDemos';
import { renderWithIcons } from '../testIcons';

// The panel and the demo beside it are lazy chunks whose first load transforms core and ui; loading both first leaves
// the test timing the toggle, not a demo chunk still loading under a busy run.
beforeAll(() => Promise.all([import('../DemoDevtools'), DEMOS[0].load()]), 60_000);
beforeAll(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  (HTMLCanvasElement.prototype as unknown as { getContext: () => null }).getContext = () => null;
});
afterEach(cleanup);

describe('the demo devtools toggle', () => {
  it('opens the devtools panel beside the demo in a development build', async () => {
    window.history.replaceState(null, '', `/#${DEMOS[0].id}`);
    renderWithIcons(<WeaselDemos />);
    expect(screen.queryByRole('region', { name: 'Devtools' })).toBeNull();
    fireEvent.click(await screen.findByRole('switch', { name: 'Devtools' }));
    expect(await screen.findByRole('region', { name: 'Devtools' })).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Devtools' }));
    expect(screen.queryByRole('region', { name: 'Devtools' })).toBeNull();
  });
});
