import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CallDetails } from '../Packages/reference/Callable';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const html = (text: string) => [{ kind: 'html' as const, html: `<p>${text}</p>` }];

it('draws two destructured parameters, both named options, without a key clash', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { container } = render(
    <CallDetails
      params={[
        { name: 'options', optional: false, rest: false, type: ['A'], doc: html('The first.') },
        { name: 'options', optional: true, rest: false, type: ['B'], doc: html('The second.') },
      ]}
    />,
  );
  expect([...container.querySelectorAll('dd')].map((dd) => dd.textContent)).toEqual(['The first.', 'The second.']);
  expect(error.mock.calls.filter((call) => String(call[0]).includes('same key'))).toEqual([]);
});

it('marks a rest parameter as the declaration does, with no optional mark', () => {
  const { container } = render(
    <CallDetails params={[{ name: 'paths', optional: false, rest: true, type: ['Path[]'], doc: [] }]} />,
  );
  expect(container.querySelector('dt code')?.textContent).toBe('...paths');
});
