import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { expect, it, vi } from 'vitest';
import { AnnotationsContext } from '../controls/AnnotationsContext';
import { createMarkStore } from '../records/store';
import { CalibrationResults, PICTURE_TARGET } from './CalibrationResults';
import { DEFAULT_CONDITION } from './condition';
import { CONTENT } from './exercises';

const pending: ((took: boolean) => void)[] = [];

vi.mock('@weasel-js/react', async (original) => ({
  ...(await original<typeof import('@weasel-js/react')>()),
  copyText: () => new Promise<boolean>((resolve) => pending.push(resolve)),
}));

it('shows the newest copy, when an earlier copy of another run settles after it', async () => {
  const store = createMarkStore({ targets: () => [{ id: PICTURE_TARGET, content: CONTENT }] });
  renderWithIcons(
    <AnnotationsContext.Provider value={store}>
      <CalibrationResults
        config={DEFAULT_CONDITION}
        picture={{ current: null }}
        frame={{ current: null }}
      />
    </AnnotationsContext.Provider>,
  );
  const button = screen.getByRole('button', { name: 'Copy report' });
  fireEvent.click(button);
  act(() => {
    store.add({
      target: PICTURE_TARGET,
      kind: 'rect',
      frac: { x: 0.1, y: 0.1, width: 0.1, height: 0.1 },
    });
  });
  fireEvent.click(button);
  expect(pending).toHaveLength(2);

  await act(async () => pending[1]?.(true));
  expect(screen.getByText(/· copied/)).toBeTruthy();
  await act(async () => pending[0]?.(false));
  expect(screen.getByText(/· copied/)).toBeTruthy();
  expect(screen.queryByText(/copy failed/)).toBeNull();
});
