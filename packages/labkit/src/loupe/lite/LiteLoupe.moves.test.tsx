import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { LensSource, LensSourceRequest } from '../sources/lensSource';
import { LiteLoupe } from './LiteLoupe';

afterEach(() => vi.restoreAllMocks());

/** A source recording every request it is sent. */
function recordingSource() {
  const requests: LensSourceRequest<unknown>[] = [];
  const source: LensSource<unknown> = {
    kind: 'live',
    produces: 'dom',
    label: () => 'Recorded',
    status: () => true,
    subscribe: () => () => {},
    attach(_slot, request) {
      requests.push(request);
      return { update: (next) => requests.push(next), detach: () => {} };
    },
  };
  return { source, requests };
}

function Host({ source }: { source: LensSource<unknown> }) {
  const ref = useRef<HTMLDivElement | null>(null);
  return (
    <div ref={ref} data-testid="host">
      <LiteLoupe hostRef={ref} source={source} enabled />
    </div>
  );
}

const host = () => screen.getByTestId('host');

it('re-aims the capture at the host’s new place after a scroll moves it under a still lens', () => {
  const { source, requests } = recordingSource();
  render(<Host source={source} />);
  fireEvent.pointerMove(host(), { clientX: 40, clientY: 25 });
  expect(requests.at(-1)?.reticle).toEqual({ x: 40, y: 25 });
  vi.spyOn(host(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -30, 0, 0));
  act(() => {
    window.dispatchEvent(new Event('scroll'));
  });
  expect(requests.at(-1)?.reticle).toEqual({ x: 40, y: -5 });
});
