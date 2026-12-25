import { LabContextProvider, type LabContextValue } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IssuesAnswer } from '../../vite/issues/answer';
import { StoryGlobalsContext } from '../StoryGlobalsContext';
import { TrackedIssues } from './TrackedIssues';

const CHECKOUT = {
  repo: { slug: 'acme/widgets', url: 'https://github.com/acme/widgets' },
  branch: 'main',
  commit: 'abc1234',
} satisfies IssuesAnswer;

const lab = {
  instruments: [{ name: 'slider--basic', config: f.schema({ max: f.number(100) }) }],
  trials: [{ id: 't1', instrumentName: 'slider--basic', config: { max: 10, $globals: { mode: 'lab' } } }],
  focusedTrialId: 't1',
} as unknown as LabContextValue;

const JSON_HEADERS = { headers: { 'Content-Type': 'application/json' } };

function serve(answer: IssuesAnswer, status = 200) {
  const fetch = vi.fn(async () => new Response(JSON.stringify(answer), { status, ...JSON_HEADERS }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function mount() {
  return renderWithIcons(
    <LabContextProvider value={lab}>
      <StoryGlobalsContext.Provider value={{ mode: 'dark' }}>
        <TrackedIssues base="/" storyId="slider--basic" trialId="t1" component="Slider" />
      </StoryGlobalsContext.Provider>
    </LabContextProvider>,
  );
}

/** Opens the report form and waits out the checkout read it asks for. */
async function openReport() {
  fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
  await waitFor(() => expect(screen.queryByText('Reading the checkout…')).toBeNull());
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('TrackedIssues', () => {
  it('lists what the dev server answers for the component', async () => {
    const fetch = serve({ ...CHECKOUT, issues: [{ number: 3, title: 'Thumb drifts', url: 'https://x.test/3', opened: '2026-10-20T00:00:00Z' }] });
    mount();
    expect(await screen.findByRole('link', { name: /Thumb drifts/ })).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith('/__forge/issues?component=Slider', expect.anything());
  });

  it('shows why gh cannot list issues in place of the list, and still takes reports', async () => {
    serve({ ...CHECKOUT, unavailable: 'The GitHub CLI (gh) is not installed.' });
    mount();
    expect(await screen.findByText('The GitHub CLI (gh) is not installed.')).toBeTruthy();
    await openReport();
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Thumb drifts' } });
    expect(screen.getByRole('button', { name: 'Report' }).hasAttribute('disabled')).toBe(false);
  });

  it('says a gh failure could not list issues', async () => {
    serve({ ...CHECKOUT, error: 'HTTP 502' }, 502);
    mount();
    expect(await screen.findByText('Could not list issues: HTTP 502')).toBeTruthy();
  });

  it('opens GitHub’s new-issue page for a report, linking back to the trial with its knobs and globals', async () => {
    serve({ ...CHECKOUT, issues: [] });
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    mount();
    await screen.findByText('No open issues for Slider.');
    await openReport();
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Thumb drifts' } });
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    expect(open).toHaveBeenCalledTimes(1);
    const url = new URL(open.mock.calls[0]![0] as string);
    expect(`${url.origin}${url.pathname}`).toBe('https://github.com/acme/widgets/issues/new');
    expect(url.searchParams.get('labels')).toBe('forge:Slider');
    const body = url.searchParams.get('body')!;
    expect(body).toContain('#/slider--basic?max=10&%24globals.mode=dark');
    expect(body).toContain('**Commit:** abc1234');
  });

  it('keeps the draft with a link to the new-issue page when the browser blocks the tab, and closes it when it opens', async () => {
    serve({ ...CHECKOUT, issues: [] });
    const tab = { opener: window } as unknown as Window;
    const open = vi.spyOn(window, 'open').mockImplementationOnce(() => null).mockImplementationOnce(() => tab);
    mount();
    await screen.findByText('No open issues for Slider.');
    await openReport();
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Thumb drifts' } });
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    const link = screen.getByRole('link', { name: 'Open the report on GitHub' });
    expect(link.getAttribute('href')).toBe(open.mock.calls[0]![0]);
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Thumb drifts');
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    expect(tab.opener).toBeNull();
    expect(screen.queryByLabelText('Title')).toBeNull();
  });

  it('links a report to the trial its draft belongs to, not whichever has focus', async () => {
    serve({ ...CHECKOUT, issues: [] });
    const open = vi.spyOn(window, 'open').mockImplementation(() => ({}) as Window);
    const two = {
      ...lab,
      trials: [...lab.trials, { id: 't2', instrumentName: 'slider--basic', config: { max: 3 } }],
    } as unknown as LabContextValue;
    renderWithIcons(
      <LabContextProvider value={two}>
        <TrackedIssues base="/" storyId="slider--basic" trialId="t2" component="Slider" />
      </LabContextProvider>,
    );
    await screen.findByText('No open issues for Slider.');
    await openReport();
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Thumb drifts' } });
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    const body = new URL(open.mock.calls[0]![0] as string).searchParams.get('body')!;
    expect(body).toContain('#/slider--basic?max=3');
  });

  it('disables Report when a new tracker base fails to answer, rather than reporting the old checkout', async () => {
    serve({ ...CHECKOUT, issues: [] });
    const view = mount();
    await screen.findByText('No open issues for Slider.');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('down', { status: 502 })));
    view.rerender(
      <LabContextProvider value={lab}>
        <StoryGlobalsContext.Provider value={{ mode: 'dark' }}>
          <TrackedIssues base="/other/" storyId="slider--basic" trialId="t1" component="Slider" />
        </StoryGlobalsContext.Provider>
      </LabContextProvider>,
    );
    await screen.findByText(/^Could not list issues/);
    fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Thumb drifts' } });
    expect(screen.getByRole('button', { name: 'Report' }).hasAttribute('disabled')).toBe(true);
  });

  it('names the commit checked out when the report opens, not when the panel first listed', async () => {
    serve({ ...CHECKOUT, issues: [] });
    const open = vi.spyOn(window, 'open').mockImplementation(() => ({}) as Window);
    mount();
    await screen.findByText('No open issues for Slider.');
    const later = serve({ ...CHECKOUT, commit: 'def5678', issues: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
    await waitFor(() => expect(later).toHaveBeenCalled());
    await act(() => new Promise((r) => setTimeout(r, 0)));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Thumb drifts' } });
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    expect(new URL(open.mock.calls[0]![0] as string).searchParams.get('body')).toContain('**Commit:** def5678');
  });

  it('disables Report while the checkout asked for on opening the form is still being read', async () => {
    serve({ ...CHECKOUT, issues: [] });
    const open = vi.spyOn(window, 'open').mockImplementation(() => ({}) as Window);
    mount();
    await screen.findByText('No open issues for Slider.');
    let answer!: (response: Response) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))));
    fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Thumb drifts' } });
    const report = screen.getByRole('button', { name: 'Report' });
    expect(report.hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('Reading the checkout…')).toBeTruthy();
    expect(screen.queryByText('Reporting is not connected yet.')).toBeNull();
    expect(screen.getByText('No open issues for Slider.')).toBeTruthy();
    fireEvent.click(report);
    expect(open).not.toHaveBeenCalled();
    await act(async () => answer(new Response(JSON.stringify({ ...CHECKOUT, branch: 'b', commit: 'def5678', issues: [] }), JSON_HEADERS)));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Report' }).hasAttribute('disabled')).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    const body = new URL(open.mock.calls[0]![0] as string).searchParams.get('body')!;
    expect(body).toContain('**Commit:** def5678');
    expect(body).toContain('**Branch:** `b`');
  });

  it('keeps an open draft when the page regains focus, and reports the checkout read then', async () => {
    serve({ ...CHECKOUT, issues: [] });
    const open = vi.spyOn(window, 'open').mockImplementation(() => ({}) as Window);
    mount();
    await screen.findByText('No open issues for Slider.');
    fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Thumb drifts' } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Report' }).hasAttribute('disabled')).toBe(false));
    let answer!: (response: Response) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))));
    fireEvent.focus(window);
    expect(screen.getByRole('button', { name: 'Report' }).hasAttribute('disabled')).toBe(true);
    await act(async () => answer(new Response(JSON.stringify({ ...CHECKOUT, commit: 'fed9876', issues: [] }), JSON_HEADERS)));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Report' }).hasAttribute('disabled')).toBe(false));
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Thumb drifts');
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    expect(new URL(open.mock.calls[0]![0] as string).searchParams.get('body')).toContain('**Commit:** fed9876');
  });

  it('asks for the checkout again when the page regains focus', async () => {
    serve({ ...CHECKOUT, issues: [] });
    mount();
    await screen.findByText('No open issues for Slider.');
    const later = serve({ ...CHECKOUT, issues: [] });
    fireEvent.focus(window);
    await waitFor(() => expect(later).toHaveBeenCalled());
  });

  it('keeps Report disabled when the checkout names no GitHub repository', async () => {
    serve({ repo: null, branch: 'main', commit: 'abc1234', unavailable: 'This checkout’s origin is not a GitHub repository.' });
    mount();
    await screen.findByText('This checkout’s origin is not a GitHub repository.');
    fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Thumb drifts' } });
    expect(screen.getByRole('button', { name: 'Report' }).hasAttribute('disabled')).toBe(true);
  });
});
