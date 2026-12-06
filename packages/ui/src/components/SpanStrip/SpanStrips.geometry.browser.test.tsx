import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SpanStrip } from '@weasel-js/ui/components/SpanStrip';

// Where boxes land and what color resolves to are layout and computed style, which jsdom does not do.

afterEach(cleanup);

const strip = (name: string) => screen.getByRole('meter', { name });

describe('a span', () => {
  it('paints no wider than its share of the strip, and paints nothing with no length', () => {
    const spans = [
      { id: 'a', label: 'alpha', ms: 1, start: 0 }, { id: 'b', label: 'beta', ms: 0, start: 10 }, { id: 'c', label: 'c', ms: 89, start: 11 },
    ];
    render(<div style={{ width: 302 }}><SpanStrip aria-label="s" window={{ from: 0, to: 100 }} at={100} spans={spans} /></div>);
    const [a, b] = [...strip('s').querySelectorAll(':scope > [data-state]')].map((el) => el.getBoundingClientRect().width);
    expect(a).toBeCloseTo(3, 0);
    expect(b).toBeCloseTo(0, 0);
  });
});
