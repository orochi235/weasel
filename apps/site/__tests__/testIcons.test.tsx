import { cleanup, screen } from '@testing-library/react';
import type { IconTable } from '@weasel-js/icons';
import { useIconGlyph } from '@weasel-js/icons/react';
import { afterEach, expect, it } from 'vitest';
import { renderWithIcons } from '../testIcons';

afterEach(cleanup);

const extra: IconTable = {
  namespace: 'site-test', owner: 'site-test',
  icons: { dot: { body: '<circle r="1"/>', group: 'Test', tags: [] } },
};

function Probe() {
  const rig = useIconGlyph('rig:bone') ? 'rig' : 'no rig';
  const added = useIconGlyph('site-test:dot') ? 'added' : 'no added';
  return <span>{`${rig} ${added}`}</span>;
}

it('keeps the site tables beside the tables a caller adds', () => {
  renderWithIcons(<Probe />, { icons: [extra] });
  expect(screen.getByText('rig added')).toBeTruthy();
});
