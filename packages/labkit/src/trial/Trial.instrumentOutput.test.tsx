/** An instrument's `render` runs in a component of its own, under the trial's providers. */
import { screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it } from 'vitest';
import type { Instrument } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { useTrialTitle } from './trialTitle';

describe("an instrument's render", () => {
  it("sees the trial's providers through a hook it calls directly", async () => {
    const titled: Instrument = {
      name: 'Titled',
      title: 'beauty',
      initialState: () => ({}),
      render: function TitleReadout() {
        return <p data-testid="read">{useTrialTitle() ?? 'none'}</p>;
      },
    };
    await renderSettled(<Lab instruments={[titled]} />, { wrapper: withIcons });
    expect(screen.getByTestId('read')).toHaveTextContent('beauty');
  });
});
