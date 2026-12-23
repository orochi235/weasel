import { afterEach, describe, expect, it, vi } from 'vitest';

async function enabledWith(flag: string): Promise<(ns?: string) => boolean> {
  localStorage.setItem('weasel.debug', flag);
  vi.resetModules();
  return (await import('./dlog')).isDebugEnabled;
}

afterEach(() => {
  localStorage.removeItem('weasel.debug');
  localStorage.removeItem('weaseldraw.debug');
});

describe('isDebugEnabled', () => {
  it('turns on only the namespaces a list names', async () => {
    const on = await enabledWith('tools,selection');
    expect(on('tools')).toBe(true);
    expect(on('history')).toBe(false);
  });

  it('turns on every namespace when a list holds `*`', async () => {
    const on = await enabledWith('tools, *');
    expect(on('history')).toBe(true);
  });

  it.each(['0', 'false', 'off', 'no', 'FALSE'])('reads %s as off, not as a namespace', async (flag) => {
    const on = await enabledWith(flag);
    expect(on()).toBe(false);
    expect(on(flag)).toBe(false);
  });

  it.each(['false', '', '  ', ' , '])('reads the next key when the first holds %j', async (flag) => {
    localStorage.setItem('weaseldraw.debug', 'tools');
    const on = await enabledWith(flag);
    expect(on('tools')).toBe(true);
  });

  it.each([' true ', ' 1', '* '])('turns on every namespace for %j, spaces and all', async (flag) => {
    const on = await enabledWith(flag);
    expect(on('history')).toBe(true);
  });
});

describe('isDebugEnabled without storage access', () => {
  it('leaves tracing off when reading localStorage throws', async () => {
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('denied', 'SecurityError'); },
    });
    try {
      vi.resetModules();
      const { isDebugEnabled } = await import('./dlog');
      expect(isDebugEnabled('tools')).toBe(false);
    } finally {
      if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    }
  });
});
