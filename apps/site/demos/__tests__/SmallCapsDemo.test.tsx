import { cleanup, render } from '@testing-library/react';
import type { FaceMetrics } from '@weasel-js/font';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SmallCapsDemo } from '../SmallCapsDemo';

const face: { current: FaceMetrics | undefined } = { current: undefined };
vi.mock('@weasel-js/font', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/font')>();
  return { ...real, faceMetricsOf: () => face.current };
});

afterEach(() => {
  cleanup();
  face.current = undefined;
});

const hint = (container: HTMLElement) => container.querySelector('.ckd-hint')!.textContent!;

describe('SmallCapsDemo', () => {
  it('calls the scale the fallback while the face has no heights', () => {
    const { container } = render(<SmallCapsDemo />);
    expect(hint(container)).toContain('70.0%, the fallback');
    expect(hint(container)).not.toContain('OS/2');
  });

  it('calls the fallback a fallback for a face with only one of the heights', () => {
    face.current = { xHeight: 0.5 };
    const { container } = render(<SmallCapsDemo />);
    expect(hint(container)).toContain('the fallback');
  });

  it("credits the face's OS/2 heights when it has both", () => {
    face.current = { xHeight: 0.5, capHeight: 0.7 };
    const { container } = render(<SmallCapsDemo />);
    expect(hint(container)).toContain('71.4%');
    expect(hint(container)).toContain('OS/2');
  });
});
