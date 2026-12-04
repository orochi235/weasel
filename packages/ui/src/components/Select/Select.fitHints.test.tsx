import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Select } from './Select';
import s from './Select.module.css';

afterEach(cleanup);

const OPTIONS = [{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }];
const sizerText = (root: Element) => [...root.querySelector(`.${s.sizer}`)!.children].map((c) => c.textContent);

describe("a width='fit' Select's sizer", () => {
  it('holds the same hints whether or not the select is mixed', () => {
    const { container, rerender } = render(<Select aria-label="Snap" width="fit" options={OPTIONS} selectedKey="on" mixed={false} />);
    const unmixed = sizerText(container);
    expect(unmixed).toContain('Mixed');
    rerender(<Select aria-label="Snap" width="fit" options={OPTIONS} selectedKey="on" mixed />);
    expect(sizerText(container)).toEqual(unmixed);
  });

  it('holds its placeholder beside Mixed', () => {
    const { container } = render(<Select aria-label="Snap" width="fit" placeholder="Choose" options={OPTIONS} mixed />);
    expect(sizerText(container)).toEqual(['Choose', 'Mixed', 'On', 'Off']);
  });
});
