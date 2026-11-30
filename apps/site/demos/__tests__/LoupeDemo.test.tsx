import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { createLoupe as CreateLoupe } from '@weasel-js/hud';
import { LoupeDemo } from '../LoupeDemo';

type LoupeOpts = Parameters<typeof CreateLoupe>[0];

const built = vi.hoisted(() => [] as LoupeOpts[]);
vi.mock('@weasel-js/hud', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/hud')>();
  return {
    ...real,
    createLoupe: (opts: LoupeOpts) => { built.push(opts); return real.createLoupe(opts); },
  };
});

beforeAll(() => { vi.stubGlobal('createImageBitmap', () => new Promise(() => {})); });
afterEach(() => { cleanup(); built.length = 0; });

describe('LoupeDemo', () => {
  it("follows the lens's own zoom and mode, and keeps them when edit-through is toggled", () => {
    render(<LoupeDemo />);
    expect(built.length).toBeGreaterThan(0);
    const lens = built.at(-1)!;
    expect(lens.zoomStops?.at(-1)).toBe(16);
    act(() => { lens.onFactorChange?.(16); lens.onModeChange?.('pixel'); });
    expect(screen.getByText('16×')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: 'edit through the lens' }));
    const rebuilt = built.at(-1)!;
    expect(rebuilt).not.toBe(lens);
    expect([rebuilt.factor, rebuilt.mode]).toEqual([16, 'pixel']);
  });
});
