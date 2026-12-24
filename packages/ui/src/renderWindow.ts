/**
 * Calls `expire` once the render a key asked for has had its chance: after one frame, or 100 ms in a hidden tab, which
 * runs no frames. Returns the way to call it off.
 */
export function afterRenderWindow(expire: () => void): () => void {
  const cancel = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };
  const end = () => { cancel(); expire(); };
  const frame = requestAnimationFrame(end);
  const timer = setTimeout(end, 100);
  return cancel;
}
