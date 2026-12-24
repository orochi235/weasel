import { render, screen } from '@testing-library/react';
import { isCanvasFont } from '@weasel-js/font';
import { describe, expect, it, vi } from 'vitest';

const renderSceneToPixels = vi.fn();

vi.mock('@weasel-js/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@weasel-js/core')>(),
  warmRender: () => Promise.reject(new Error('font failed to load')),
  renderSceneToPixels: (...args: unknown[]) => renderSceneToPixels(...args),
}));

const { RenderToPixelsDemo } = await import('../RenderToPixelsDemo');

describe('RenderToPixelsDemo', () => {
  it('reports a failed warmup rather than an identical verdict', async () => {
    render(<RenderToPixelsDemo />);
    expect(await screen.findByText('render failed: font failed to load')).toBeTruthy();
    expect(renderSceneToPixels).not.toHaveBeenCalled();
  });

  it('enrolls Arial only while it is mounted', () => {
    const { unmount } = render(<RenderToPixelsDemo />);
    expect(isCanvasFont('Arial')).toBe(true);
    unmount();
    expect(isCanvasFont('Arial')).toBe(false);
  });
});
