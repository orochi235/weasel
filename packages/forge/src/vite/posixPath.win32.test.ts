import { describe, expect, it, vi } from 'vitest';
import { isWithin, posixResolve } from './posixPath.ts';

vi.mock('node:path', async (actual) => {
  const path = await actual<typeof import('node:path')>();
  return { ...path.win32, default: path.win32 };
});

describe('posixResolve on Windows', () => {
  it('resolves to the slashed path vite writes for a module id', () => {
    expect(posixResolve('C:\\app', 'src/Button.stories.tsx')).toBe('C:/app/src/Button.stories.tsx');
    expect(posixResolve('C:\\app\\src\\Button.stories.tsx')).toBe('C:/app/src/Button.stories.tsx');
  });
});

describe('isWithin on Windows', () => {
  it('takes a path on another drive as outside, and a name starting with two dots as inside', () => {
    expect(isWithin('C:/app', 'D:/lib/helpers.ts')).toBe(false);
    expect(isWithin('C:/app', 'C:/lib/helpers.ts')).toBe(false);
    expect(isWithin('C:/app', 'C:/')).toBe(false);
    expect(isWithin('C:/app', 'C:/app/..parts/helpers.ts')).toBe(true);
    expect(isWithin('C:/app', 'C:/app')).toBe(true);
  });
});
