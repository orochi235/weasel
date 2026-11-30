import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Scene } from '@weasel-js/core';

type AnyScene = Scene<unknown, string, { x: number; y: number }>;
const scenes = vi.hoisted(() => [] as AnyScene[]);
vi.mock('@weasel-js/core', async (importOriginal) => {
  const core = await importOriginal<typeof import('@weasel-js/core')>();
  return {
    ...core,
    useScene: (opts: never) => {
      const scene = core.useScene(opts) as unknown as AnyScene;
      if (!scenes.includes(scene)) scenes.push(scene);
      return scene;
    },
  };
});

const { D3SortableDemo } = await import('../D3SortableDemo');

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('D3SortableDemo', () => {
  it('keeps an order pressed again, and deals a new one for shuffle', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date', 'setTimeout', 'clearTimeout'] });
    const settle = (): void => { act(() => { vi.advanceTimersByTime(2000); }); };
    scenes.length = 0;
    render(<D3SortableDemo />);
    const order = () => [...scenes[0]!.nodes.values()].sort((a, b) => a.pose.x - b.pose.x).map((n) => n.id).join();
    const press = (name: string): void => { fireEvent.click(screen.getByRole('radio', { name })); settle(); };

    press('desc');
    const desc = order();
    press('desc');
    expect(screen.getByRole('radio', { name: 'desc' }).getAttribute('aria-checked')).toBe('true');
    expect(order()).toBe(desc);

    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    press('shuffle');
    const first = order();
    random.mockReturnValue(0.999);
    press('shuffle');
    expect(screen.getByRole('radio', { name: 'shuffle' }).getAttribute('aria-checked')).toBe('true');
    expect(order()).not.toBe(first);
  });
});
