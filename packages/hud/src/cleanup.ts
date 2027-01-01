export function cleanupScope() {
  const callbacks: (() => void)[] = [];
  let closed = false;
  const clean = (fn: () => void) => {
    try { fn(); } catch (err) { console.error('weasel-hud: cleanup threw', err); }
  };
  return {
    add(fn: () => void) {
      if (closed) clean(fn);
      else callbacks.push(fn);
    },
    close() {
      if (closed) return;
      closed = true;
      for (const fn of callbacks.reverse()) clean(fn);
      callbacks.length = 0;
    },
    get closed() { return closed; },
  };
}
