import { render } from '@testing-library/react';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { useHostConditions } from './hostConditions';

const globals = {};
const overrides = { '--fg-test-override': 'red' };

it.each([
  { selector: '.inner', values: ['', 'red', ''] },
  { selector: ':root', values: ['red', 'red', 'red'] },
  { selector: '[data-root]', values: ['red', 'red', 'red'] },
])('applies host overrides at $selector', ({ selector, values }) => {
  function Host() {
    const [host, setHost] = useState<HTMLDivElement | null>(null);
    useHostConditions(host, { hostId: 'override-test', globals, overrides, setup: { cssVarsScope: selector } });
    return (
      <div ref={setHost} data-fg-host="override-test" data-root>
        <div className="inner" />
        <div className="sibling" />
      </div>
    );
  }
  const { container } = render(<Host />);
  expect(Array.from(container.querySelectorAll('div'), (el) => getComputedStyle(el).getPropertyValue('--fg-test-override'))).toEqual(values);
});
