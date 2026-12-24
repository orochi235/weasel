import { act, render, screen } from '@testing-library/react';
import { type LabContextValue, TrialIdContext } from '@weasel-js/labkit';
import type { LensOverlayProps } from '@weasel-js/labkit/loupe';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { StoryGlobals } from '../../protocol/messages';
import { CaptureInputs, LoupeProvider } from './CaptureInputs';
import type { ForgeComparison } from './conditions';
import { ForgeLoupe } from './ForgeLoupe';
import { hosts, request } from './pixels.fixture';

// The lens overlay is stood in for by the one thing this asks of it: the caption `describe` gives a compared lens.
const drawn = vi.hoisted(() => ({ captions: 0 }));

vi.mock('@weasel-js/labkit', async (actual) => ({
  ...(await actual<typeof import('@weasel-js/labkit')>()),
  useLabContext: () => LAB,
}));
vi.mock('@weasel-js/labkit/loupe', async (actual) => ({
  ...(await actual<typeof import('@weasel-js/labkit/loupe')>()),
  LensActions: () => null,
  useLensRemeasure: () => {},
  LensOverlay: ({ describe }: LensOverlayProps<ForgeComparison>) => {
    drawn.captions += 1;
    const { reticle } = request(50);
    return <output>{describe?.({ kind: 'custom', globals: { mode: 'light' } }, { lensId: 'lens-0', reticle, source: 'live' })}</output>;
  },
}));

const LAB = { mode: 'light', trials: [], instruments: [] } as unknown as LabContextValue;

afterEach(() => document.body.replaceChildren());

it("names a story's declared global anew when its trial republishes it, and draws nothing again for any other input", () => {
  hosts();
  let set: (next: { globals: StoryGlobals; state: number }) => void = () => {};
  const entry = { id: 'ui-a--b' };
  function Trial() {
    const [{ globals, state }, setInputs] = useState({ globals: { mode: 'dark' } as StoryGlobals, state: 0 });
    set = setInputs;
    return <CaptureInputs entry={entry} layout="padded" config={{}} state={state} storyGlobals={globals} />;
  }
  const declarations = {
    mode: { label: 'Mode', default: 'light', options: ['light', 'dark', 'sepia'].map((value) => ({ value, label: value })) },
  };
  render(
    <LoupeProvider>
      <ForgeLoupe declarations={declarations} modeGlobal="mode" />
      <TrialIdContext.Provider value="trial-a">
        <Trial />
      </TrialIdContext.Provider>
    </LoupeProvider>,
  );
  const caption = () => screen.getAllByRole('status').map((el) => el.textContent).join(' ');
  expect(caption()).toContain('dark');
  act(() => set({ globals: { mode: 'sepia' }, state: 0 }));
  expect(caption()).toContain('sepia');
  const before = drawn.captions;
  act(() => set({ globals: { mode: 'sepia' }, state: 1 }));
  expect(drawn.captions).toBe(before);
});
