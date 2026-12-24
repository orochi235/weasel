import { Component, createElement, lazy, useState, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react';
import { useWindowEvent } from '@weasel-js/react';
import { Button } from '@weasel-js/ui/components/Button';

/** A hash-routed dev page: where it lives, how its chunk loads, and whether it reads a density up. */
export interface DevRoute {
  readonly hash: string;
  readonly load: () => Promise<{ default: ComponentType }>;
  /** Read rather than worked in, so its text is set a density up. */
  readonly roomy?: boolean;
}

// The dev surfaces load on demand: `RegistryInspector` reaches `dev/sourceLookup`, which embeds an index of every
// export in the kit, and importing them statically put all of that in the entry bundle for every visitor.
export const DEV_SURFACES: readonly DevRoute[] = [
  { hash: '#/dev/toolkits', load: () => import('./dev/ToolkitBuilder').then((m) => ({ default: m.ToolkitBuilder })) },
  {
    hash: '#/dev/registry',
    load: () => import('./dev/RegistryInspector').then((m) => ({ default: m.RegistryInspector })),
    roomy: true,
  },
  { hash: '#/dev/assets', load: () => import('./dev/AssetsPage').then((m) => ({ default: m.AssetsPage })) },
];

/** The route `hash` names: one it equals, or continues past at a `/` or `?`. Any other hash names none. */
export function resolveDevRoute(hash: string, routes: readonly DevRoute[] = DEV_SURFACES): DevRoute | null {
  return routes.find((route) => {
    if (!hash.startsWith(route.hash)) return false;
    const next = hash.charAt(route.hash.length);
    return next === '' || next === '/' || next === '?';
  }) ?? null;
}

/** The route the window's hash names, following it as it changes. */
export function useDevRoute(routes: readonly DevRoute[] = DEV_SURFACES): DevRoute | null {
  const [hash, setHash] = useState(() => window.location.hash);
  useWindowEvent('hashchange', () => setHash(window.location.hash));
  return resolveDevRoute(hash, routes);
}

// React keeps a lazy component's rejection, so a route whose chunk failed is dropped here and loads afresh next time.
const loaded = new WeakMap<DevRoute, LazyExoticComponent<ComponentType>>();

function surfaceOf(route: DevRoute): LazyExoticComponent<ComponentType> {
  let surface = loaded.get(route);
  if (!surface) {
    surface = lazy(route.load);
    loaded.set(route, surface);
  }
  return surface;
}

interface BoundaryProps {
  route: DevRoute;
  onRetry: () => void;
  children: ReactNode;
}

class DevRouteBoundary extends Component<BoundaryProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(): void {
    loaded.delete(this.props.route);
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" style={{ padding: 'var(--wzl-space-6)' }}>
        <p>This page could not be loaded.</p>
        <p>
          <Button size="sm" onClick={this.props.onRetry}>Try again</Button>
          {' '}
          <a href="#/">Back to the drawing</a>
        </p>
      </div>
    );
  }
}

/** The page `route` names, behind a boundary that catches its chunk failing to load and offers a retry. A new route,
 *  or a retry, mounts a fresh boundary. */
export function DevRouteSurface({ route }: { route: DevRoute }): ReactNode {
  const [attempt, setAttempt] = useState(0);
  return (
    <DevRouteBoundary key={`${route.hash}#${attempt}`} route={route} onRetry={() => setAttempt((n) => n + 1)}>
      {createElement(surfaceOf(route))}
    </DevRouteBoundary>
  );
}
