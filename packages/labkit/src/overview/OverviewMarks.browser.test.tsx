import '@weasel-js/theme/tokens.css';
import 'windease/styles.css';
import '../styles.less';
import { act, cleanup } from '@testing-library/react';
import { type AnnotationsApi, defineInstrument, Lab, useAnnotations } from '@weasel-js/labkit';
import { TrialOverview } from '@weasel-js/labkit/overview';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, expect, test } from 'vitest';

// Where a target sits on the stage is layout, and what reports its moving is a
// ResizeObserver and the move watcher: only a real browser has them.

afterEach(cleanup);

test('marks follow a target that moves with no annotation change', async () => {
  const pane = { current: null as HTMLDivElement | null };
  const spacer = { current: null as HTMLDivElement | null };
  let api: AnnotationsApi | null = null;
  function Body() {
    api = useAnnotations();
    return (
      <div>
        <div
          ref={(el) => {
            spacer.current = el;
          }}
          style={{ height: 80 }}
        />
        <div
          ref={(el) => {
            pane.current = el;
          }}
          style={{ width: 200, height: 100 }}
        />
      </div>
    );
  }
  const marked = defineInstrument<Record<string, never>, Record<string, never>>({
    name: 'Marked',
    initialState: () => ({}),
    render: () => <Body />,
    stage: {
      size: { width: 400, height: 300 },
      overlay: () => <TrialOverview width={200} height={150} render={() => <div />} />,
    },
    annotations: {
      targets: () => [{ id: 'pane', ref: pane, content: { width: 200, height: 100 } }],
    },
  });
  const { container } = renderWithIcons(
    <div style={{ width: 900, height: 600 }}>
      <Lab instruments={[marked]} />
    </div>,
  );
  await expect.poll(() => api).not.toBeNull();
  await act(async () => {
    (api as unknown as AnnotationsApi).add({
      target: 'pane',
      kind: 'rect',
      frac: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 },
    });
  });
  const marks = () =>
    container.querySelector<HTMLElement>('.lk-overview__marks[data-target="pane"]');
  await expect.poll(marks).not.toBeNull();
  const top = () => Number.parseFloat(marks()?.style.getPropertyValue('--lk-overview-my') ?? '');
  const before = top();
  expect(Number.isFinite(before)).toBe(true);

  // A change React never hears of: the target moves up the stage.
  (spacer.current as HTMLDivElement).style.height = '0px';

  await expect.poll(top).toBeLessThan(before - 1);
});
