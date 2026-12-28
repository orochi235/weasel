import { createMemoryAdapter, useLabContext, type LabContextValue } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FromFrame } from '../../protocol/messages';
import { describeSchema } from '../../protocol/schema';
import type { IndexEntry } from '../../story/types';
import { connectFrame, flush, installResizeObserver } from '../labHarness';
import { Workshop } from '../Workshop';
import { useContext, useLayoutEffect } from 'react';
import { createCssVarsState, CssVarsStateContext } from './cssVarsState';
import { trialSaveKey } from './saveRecords';

installResizeObserver();

const a: IndexEntry = { id: 'x--a', title: 'X', name: 'A', exportName: 'A', file: '/x.stories.tsx' };
const ready: FromFrame = { type: 'ready', schema: describeSchema(f.schema({})), layout: 'centered', viewport: null };

afterEach(() => {
  history.replaceState(null, '', '/');
});

function mountWorkshop() {
  let state!: ReturnType<typeof createCssVarsState>;
  let lab!: LabContextValue;
  function Probe() {
    const vars = useContext(CssVarsStateContext);
    const context = useLabContext();
    useLayoutEffect(() => {
      state = vars!;
      lab = context;
    }, [vars, context]);
    return null;
  }
  const view = renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()}
    config={{ labChrome: [{ id: 'test-probe', region: 'overlay', render: () => <Probe /> }] }} />);
  return { ...view, state: () => state, lab: () => lab };
}

let cssVars: ReturnType<typeof createCssVarsState>;
const revealVar = (name: string) => cssVars.reveal(name);
const subscribeReveal = (fn: (name: string) => void) => cssVars.subscribeReveal(({ name }) => fn(name));

async function openTrial() {
  location.hash = '#/x--a';
  const workshop = mountWorkshop();
  await waitFor(() => expect(screen.getByRole('region', { name: 'Trial X > A' })).toBeInTheDocument());
  cssVars = workshop.state();
  const iframe = screen.getByRole('region', { name: 'Trial X > A' }).querySelector('iframe.fg-frame-view');
  const link = connectFrame(iframe as HTMLIFrameElement);
  link.frame.send(ready);
  await flush();
  return link;
}

const vars = () => within(screen.getByRole('region', { name: 'CSS Vars' }));

describe('revealVar', () => {
  it('opens the CSS vars panel at the token', async () => {
    const { frame } = await openTrial();
    frame.send({ type: 'vars', vars: [{ name: '--wzl-bg', value: 'rgb(1, 2, 3)', overridden: false, used: true }] });
    await flush();
    expect(screen.queryByRole('region', { name: 'CSS Vars' })).toBeNull();

    act(() => revealVar('--wzl-bg'));
    await waitFor(() => expect(vars().getByRole('group', { name: '--wzl-bg' })).toHaveAttribute('data-revealed'));
    // Not a theme token, so the panel turns to the story's own vars to show it.
    expect(vars().getByRole('radio', { name: 'Story' })).toBeChecked();
  });

  it('clears a filter hiding the token and opens its folded section', async () => {
    await openTrial();
    fireEvent.click(await screen.findByRole('button', { name: 'CSS Vars panel' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'CSS Vars' })).toBeInTheDocument());
    fireEvent.click(vars().getByRole('button', { name: 'Motion' }));
    fireEvent.change(vars().getByLabelText('Filter'), { target: { value: 'gray' } });
    expect(vars().queryByRole('group', { name: '--wzl-motion-fast' })).toBeNull();

    act(() => revealVar('--wzl-motion-fast'));
    await waitFor(() => expect(vars().getByRole('group', { name: '--wzl-motion-fast' })).toHaveAttribute('data-revealed'));
    expect(vars().getByLabelText('Filter')).toHaveValue('');
  });

  it('unfolds the outer CSS Vars section and lets it be folded again', async () => {
    await openTrial();
    fireEvent.click(screen.getByRole('button', { name: 'CSS Vars panel' }));
    const fold = await screen.findByRole('button', { name: 'CSS Vars' });
    fireEvent.click(fold);
    expect(fold).toHaveAttribute('aria-expanded', 'false');
    act(() => revealVar('--wzl-motion-fast'));
    await waitFor(() => expect(vars().getByRole('group', { name: '--wzl-motion-fast' })).toHaveAttribute('data-revealed'));
    expect(fold).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(fold);
    expect(fold).toHaveAttribute('aria-expanded', 'false');
  });

  it('hands a reveal no panel has marked to a later subscriber, and no longer once one has', async () => {
    await openTrial();
    const state = createCssVarsState();
    state.focus('test');
    state.reveal('--wzl-held');
    const early = vi.fn();
    state.subscribeReveal(early)();
    expect(early).toHaveBeenCalledWith({ name: '--wzl-held', trialId: 'test' });

    act(() => revealVar('--wzl-motion-fast'));
    await waitFor(() => expect(vars().getByRole('group', { name: '--wzl-motion-fast' })).toHaveAttribute('data-revealed'));
    const late = vi.fn();
    subscribeReveal(late)();
    expect(late).not.toHaveBeenCalled();
  });

  it('holds a reveal of a story var until the frame reports its variables, then shows it', async () => {
    const { frame } = await openTrial();
    fireEvent.click(await screen.findByRole('button', { name: 'CSS Vars panel' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'CSS Vars' })).toBeInTheDocument());
    act(() => revealVar('--wzl-bg'));
    expect(vars().queryByRole('group', { name: '--wzl-bg' })).toBeNull();

    frame.send({ type: 'vars', vars: [{ name: '--wzl-bg', value: 'rgb(1, 2, 3)', overridden: false, used: true }] });
    await flush();
    await waitFor(() => expect(vars().getByRole('group', { name: '--wzl-bg' })).toHaveAttribute('data-revealed'));
  });

  it('shows a var the story reports but does not use, turning on its unused vars', async () => {
    const { frame } = await openTrial();
    frame.send({ type: 'vars', vars: [{ name: '--idle', value: '4px', overridden: false, used: false }] });
    await flush();
    fireEvent.click(await screen.findByRole('button', { name: 'CSS Vars panel' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'CSS Vars' })).toBeInTheDocument());
    act(() => revealVar('--idle'));
    await waitFor(() => expect(vars().getByRole('group', { name: '--idle' })).toHaveAttribute('data-revealed'));
    expect(vars().getByRole('checkbox', { name: 'Show variables the story doesn’t use' })).toBeChecked();
  });

  it('drops a reveal of a token the open panel lists nowhere, so no later mount reopens it', async () => {
    const { frame } = await openTrial();
    frame.send({ type: 'vars', vars: [{ name: '--gap', value: '4px', overridden: false, used: true }] });
    await flush();
    fireEvent.click(await screen.findByRole('button', { name: 'CSS Vars panel' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'CSS Vars' })).toBeInTheDocument());
    act(() => revealVar('--wzl-listed-nowhere'));
    const late = vi.fn();
    subscribeReveal(late)();
    expect(late).not.toHaveBeenCalled();
  });

  it('drops a reveal of a token listed nowhere once the frame has reported no variables', async () => {
    const { frame } = await openTrial();
    frame.send({ type: 'vars', vars: [] });
    await flush();
    fireEvent.click(await screen.findByRole('button', { name: 'CSS Vars panel' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'CSS Vars' })).toBeInTheDocument());
    act(() => revealVar('--empty-report'));
    const late = vi.fn();
    subscribeReveal(late)();
    expect(late).not.toHaveBeenCalled();
  });

  it('marks a step a scale draws as a number, and spends the reveal', async () => {
    const { frame } = await openTrial();
    const step = (name: string, value: string) => ({ name, value, overridden: false, used: true });
    frame.send({ type: 'vars', vars: [step('--gap-0', '0px'), step('--gap-1', '4px'), step('--gap-2', '8px')] });
    await flush();
    act(() => revealVar('--gap-1'));
    await waitFor(() => expect(vars().getByRole('group', { name: '--gap-1' })).toHaveAttribute('data-revealed'));
    expect(vars().getByRole('textbox', { name: '--gap-1 value' })).toBeInTheDocument();
    const late = vi.fn();
    subscribeReveal(late)();
    expect(late).not.toHaveBeenCalled();
  });

  it('scrolls the variable list to the token, and nothing around the list', async () => {
    await openTrial();
    fireEvent.click(await screen.findByRole('button', { name: 'CSS Vars panel' }));
    await waitFor(() => expect(vars().getByRole('group', { name: '--wzl-motion-fast' })).toBeInTheDocument());
    const list = document.querySelector<HTMLElement>('.fg-css-vars__list')!;
    const token = vars().getByRole('group', { name: '--wzl-motion-fast' });
    for (const [el, height] of [[list, 50], [token, 20]] as const) {
      for (const side of ['offsetHeight', 'clientHeight'] as const) Object.defineProperty(el, side, { value: height });
      for (const side of ['offsetWidth', 'clientWidth'] as const) Object.defineProperty(el, side, { value: 100 });
    }
    list.getBoundingClientRect = () => DOMRect.fromRect({ width: 100, height: 50 });
    token.getBoundingClientRect = () => DOMRect.fromRect({ y: 100 - list.scrollTop, width: 100, height: 20 });
    const scrollIntoView = vi.fn();
    token.scrollIntoView = scrollIntoView;

    act(() => revealVar('--wzl-motion-fast'));
    await waitFor(() => expect(token).toHaveAttribute('data-revealed'));
    expect(list.scrollTop).toBe(70);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

it('keeps reveals and saves local to the workshop and drops them when the trial leaves', async () => {
  const first = mountWorkshop();
  const second = mountWorkshop();
  await waitFor(() => {
    expect(first.lab().focusedTrialId).not.toBeNull();
    expect(second.lab().focusedTrialId).not.toBeNull();
  });
  const current = first.lab().focusedTrialId!;
  const key = trialSaveKey(current);
  const attempt = { theme: 'weasel', selection: {}, committed: { overrides: {}, scales: {} } };
  first.state().saves.start(key, attempt);
  await act(async () => second.state().reveal('--another-workshop'));
  expect(first.state().pending()).toBeNull();
  expect(first.state().saves.read(key)?.saving).toBe(true);
  expect(within(first.container).queryByRole('region', { name: 'CSS Vars' })).toBeNull();

  await act(async () => first.state().reveal('--waiting-for-frame'));
  expect(first.state().pending()?.trialId).toBe(current);
  await act(async () => { first.lab().addTrial(a.id); });
  expect(first.lab().focusedTrialId).not.toBe(current);
  expect(first.state().pending()).toBeNull();

  fireEvent.click(within(first.container).getByRole('button', { name: 'CSS Vars panel' }));
  await waitFor(() => expect(within(first.container).queryByRole('region', { name: 'CSS Vars' })).toBeNull());
  await act(async () => first.lab().closeTrial(current));
  first.state().saves.report(key, { outcome: 'saved', text: 'late' }, attempt);
  expect(first.state().saves.read(key)).toBeUndefined();
});
