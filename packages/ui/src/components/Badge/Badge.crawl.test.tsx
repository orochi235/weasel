import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import type { VisibleRafOptions } from '@weasel-js/react';

const seen: VisibleRafOptions[] = [];
vi.mock('@weasel-js/react', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/react')>();
  return {
    ...real,
    useVisibleRaf: (cb: never, opts: VisibleRafOptions) => { seen.push(opts); return real.useVisibleRaf(cb, opts); },
  };
});

const { Badge } = await import('./Badge');

describe('a crawling Badge', () => {
  it('gates its frame loop on its own root, so it stops while scrolled out of view', () => {
    const { container } = render(<Badge shape="cloud" crawl>tag</Badge>);
    const target = seen.at(-1)?.target;
    const el = typeof target === 'function' ? target() : target?.current;
    expect(el).toBe(container.firstElementChild);
  });
});
