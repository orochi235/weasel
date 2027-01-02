import { expect, it, vi } from 'vitest';
import { relayRef } from './assignRef';

vi.mock('react', () => ({ version: '18.3.1' }));

it('relays React 18 mount and unmount callbacks without returning cleanup', () => {
  const ref = vi.fn();
  const release = vi.fn();
  expect(relayRef(ref, 'element', release)).toBeUndefined();
  expect(ref).toHaveBeenCalledWith('element');
  expect(relayRef(ref, null, release)).toBeUndefined();
  expect(ref).toHaveBeenLastCalledWith(null);
  expect(release).toHaveBeenCalledOnce();
});
