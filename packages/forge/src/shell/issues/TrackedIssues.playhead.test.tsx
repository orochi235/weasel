import { type ClockHandle, createClock } from '@weasel-js/clock';
import { f } from '@weasel-js/labkit/config';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, expect, it, vi } from 'vitest';

const clocks = vi.hoisted(() => new Map<string, unknown>());

vi.mock('@weasel-js/labkit', async (original) => ({
  ...(await original<typeof import('@weasel-js/labkit')>()),
  useTrialClockHandle: (id: string) => clocks.get(id) ?? null,
}));

const { LabContextProvider } = await import('@weasel-js/labkit');
const { TrackedIssues } = await import('./TrackedIssues');

afterEach(() => {
  clocks.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('links a report to the paused playhead of the trial it belongs to, whichever trial holds the URL', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      new Response(JSON.stringify({ repo: { slug: 'a/w', url: 'https://github.com/a/w' }, branch: 'main', commit: 'abc1234', issues: [] }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  );
  const handle: ClockHandle = createClock({ duration: 5000 });
  handle.clock.seek(2000);
  clocks.set('t2', handle);
  history.replaceState(null, '', '#/other--story');
  const lab = {
    instruments: [{ name: 'timeline--basic', config: f.schema({}) }],
    trials: [{ id: 't2', instrumentName: 'timeline--basic', config: {} }],
    focusedTrialId: 't2',
  };
  const open = vi.spyOn(window, 'open').mockImplementation(() => ({}) as Window);
  renderWithIcons(
    <LabContextProvider value={lab as never}>
      <TrackedIssues base="/" storyId="timeline--basic" trialId="t2" component="Timeline" />
    </LabContextProvider>,
  );
  await screen.findByText('No open issues for Timeline.');
  fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Jumps at two seconds' } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Report' }).hasAttribute('disabled')).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: 'Report' }));
  const body = new URL(open.mock.calls[0]![0] as string).searchParams.get('body')!;
  expect(body).toContain('#/timeline--basic?t=2>');
});
