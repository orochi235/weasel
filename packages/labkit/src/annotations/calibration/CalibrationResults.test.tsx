import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { expect, it } from 'vitest';
import { AnnotationsContext } from '../controls/AnnotationsContext';
import { createMarkStore } from '../records/store';
import { CalibrationResults, calibrationReport, PICTURE_TARGET } from './CalibrationResults';
import { DEFAULT_CONDITION } from './condition';
import { CONTENT } from './exercises';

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

it('drops the copy status once a mark changes the run it copied', async () => {
  const store = createMarkStore({
    targets: () => [{ id: PICTURE_TARGET, content: CONTENT }],
  });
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
  act(() => {
    store.add({
      target: PICTURE_TARGET,
      kind: 'rect',
      frac: { x: 0.1, y: 0.1, width: 0.1, height: 0.1 },
    });
  });
  expect(screen.queryByText(/copy failed/)).toBeNull();
});
