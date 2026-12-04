import '../../labTestSetup';
import { cleanup, screen } from '@testing-library/react';
import { Lab } from '@weasel-js/labkit';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, describe, expect, it } from 'vitest';
import { OctantsInstrument } from './OctantsInstrument';

afterEach(cleanup);

describe('the quatrefoil octants page', () => {
  it('offers no control that leaves its plots unchanged', () => {
    const defaults = OctantsInstrument.config!.defaults() as Record<string, unknown>;
    expect(defaults).not.toHaveProperty('rotation');
    expect(defaults).not.toHaveProperty('samples');
    expect(defaults).toHaveProperty('valleyR');
  });

  it('captions a valleyR cell with the radius the base draws, held under the spike and lobe', async () => {
    await renderSettled(<Lab instruments={[OctantsInstrument]} />, { wrapper: withIcons });
    expect(screen.queryByText('valleyR = 45')).toBeNull();
    expect(screen.getByText('valleyR = 42')).toBeInTheDocument();
    expect(screen.getByText('valleyR = 35')).toBeInTheDocument();
  });
});
