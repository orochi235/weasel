import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { expect, it } from 'vitest';
import { AnnotationsContext } from '../AnnotationsContext';
import { createMarkStore } from '../store';
import { CalibrationResults, calibrationReport } from './CalibrationResults';
import { DEFAULT_CONDITION } from './condition';

it('says the copy failed on a page with no clipboard, rather than throwing', async () => {
  const store = createMarkStore({ targets: () => [] });
  renderWithIcons(
    <AnnotationsContext.Provider value={store}>
      <CalibrationResults
        config={DEFAULT_CONDITION}
        picture={{ current: null }}
        frame={{ current: null }}
      />
    </AnnotationsContext.Provider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Copy report' }));
  await waitFor(() => expect(screen.getByText(/copy failed/)).toBeTruthy());
});

it('reports how far the pane was scrolled, so a review can tell which part of the picture showed', () => {
  const store = createMarkStore({ targets: () => [] });
  const frame = document.createElement('div');
  Object.defineProperty(frame, 'scrollTop', { value: 40 });
  const report = calibrationReport(store, { ...DEFAULT_CONDITION, scrolled: true }, [], {
    picture: null,
    frame,
  });
  expect(report.scrollport).toMatchObject({ scrollTop: 40, scrollLeft: 0 });
});
