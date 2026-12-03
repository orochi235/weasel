import { platinumTheme } from '@weasel-js/theme/themes/platinum';
import { expect, it } from 'vitest';
import { mountThemed } from './mountThemed';

it('unmounts only its own fixture, leaving another mounted beside it', () => {
  const a = mountThemed(platinumTheme, { mode: 'light' });
  const b = mountThemed(platinumTheme, { mode: 'dark' });
  try {
    a.unmount();
    expect(b.host.isConnected).toBe(true);
    expect(b.button('Plain').isConnected).toBe(true);
  } finally {
    b.unmount();
  }
});
