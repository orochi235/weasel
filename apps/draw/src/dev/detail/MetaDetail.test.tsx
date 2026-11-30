import { describe, expect, it } from 'vitest';
import { renderWithIcons } from '../../testIcons';
import type { RouteTokenSet } from '../badgeTokens';
import { TokenSetTable } from './MetaDetail';

const routeSet = (routes: string[]): RouteTokenSet => ({
  kind: 'route', id: 'route', label: 'Route', description: '',
  entries: routes.map((route) => ({ value: route, props: { route } })),
});

describe('TokenSetTable for routes', () => {
  it('draws an omitted key as the wildcard, not as the * key', () => {
    const { container } = renderWithIcons(<TokenSetTable set={routeSet(['[initial] keyDown'])} />);
    expect(container.querySelector('kbd')).toBeNull();
    expect(container.textContent).toContain('keyDown(*)');
  });

  it('draws a route the grammar rejects as its own text', () => {
    const { container } = renderWithIcons(<TokenSetTable set={routeSet(['not a route'])} />);
    expect(container.textContent).toContain('not a route');
  });
});
