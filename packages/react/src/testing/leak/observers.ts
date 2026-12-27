import { nameOf, onTarget, stackHere, type Live, type Patch } from './records';

interface Observer {
  observe?(...a: unknown[]): void;
  unobserve?(target: Node): void;
  disconnect?(): void;
  takeRecords?(): unknown[];
}

/** `Base`, counting each target it observes until it unobserves it or disconnects. */
function countingObserver(records: Set<Live>, kind: 'resize' | 'intersection' | 'mutation', Base: new (...a: never[]) => object): never {
  const watched = new WeakMap<object, Map<Node, Live>>();
  const forget = (obs: object, target?: Node) => {
    const map = watched.get(obs);
    if (!map) return;
    for (const [node, rec] of map) {
      if (target && node !== target) continue;
      records.delete(rec);
      map.delete(node);
    }
  };
  return class extends (Base as new (...a: unknown[]) => Observer) {
    observe(target: Node, ...rest: unknown[]): void {
      super.observe?.(target, ...rest);
      const map = watched.get(this) ?? new Map<Node, Live>();
      watched.set(this, map);
      if (map.has(target)) return;
      const rec = onTarget({ kind, what: `${kind} observe ${nameOf(target)}`, stack: stackHere() }, target);
      map.set(target, rec);
      records.add(rec);
    }
    unobserve(target: Node): void {
      super.unobserve?.(target);
      forget(this, target);
    }
    disconnect(): void {
      super.disconnect?.();
      forget(this);
    }
    takeRecords(): unknown[] {
      return super.takeRecords?.() ?? [];
    }
  } as never;
}

/** For a window with no ResizeObserver or IntersectionObserver, as jsdom's has none. It never calls back. */
class Inert {
  constructor(_cb?: unknown, _opts?: unknown) {}
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): unknown[] {
    return [];
  }
}

export function watchObservers({ scope, records, replace }: Patch): void {
  const own = (key: 'ResizeObserver' | 'IntersectionObserver') => (typeof scope[key] === 'function' ? scope[key] : Inert);
  replace(scope, 'ResizeObserver', countingObserver(records, 'resize', own('ResizeObserver')));
  replace(scope, 'IntersectionObserver', countingObserver(records, 'intersection', own('IntersectionObserver')));
  if (typeof scope.MutationObserver === 'function') {
    replace(scope, 'MutationObserver', countingObserver(records, 'mutation', scope.MutationObserver as never));
  }
}
