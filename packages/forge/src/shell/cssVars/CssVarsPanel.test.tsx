import { createMemoryAdapter } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import { derive } from '@weasel-js/theme/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FromFrame, ToFrame } from '../../protocol/messages';
import { describeSchema } from '../../protocol/schema';
import type { IndexEntry } from '../../story/types';
import { connectFrame, flush, installResizeObserver } from '../labHarness';
import { Workshop } from '../Workshop';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { scalesFor } from './themeScales';
import { forgetWritten } from './trialTheme';

vi.mock('./themeScales', async (original) => {
  const actual = await original<typeof import('./themeScales')>();
  return { ...actual, scalesFor: vi.fn(actual.scalesFor) };
});

installResizeObserver();

const weasel = THEME_SOURCES.weasel as ThemeDefinition;
const uiBase = weasel.seeds?.['ui-base'] as Readonly<Record<string, number | string>>;
/** The font base the panel opens on: the default density's seed. */
const fontBase = uiBase.comfortable as number;
const editedBase = fontBase + 2;
const fontSteps = ['2xs', 'xs', 'sm', 'md', 'lg', 'xl'];
const fontFactors = weasel.scales?.['font-size']?.factors as readonly number[];

const a: IndexEntry = { id: 'x--a', title: 'X', name: 'A', exportName: 'A', file: '/x.stories.tsx' };
const b: IndexEntry = { id: 'x--b', title: 'X', name: 'B', exportName: 'B', file: '/x.stories.tsx' };
const ready: FromFrame = { type: 'ready', schema: describeSchema(f.schema({})), layout: 'centered', viewport: null };

afterEach(() => {
  forgetWritten();
  history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

/** A theme store answering GET with the built weasel definition at `h1`, and PUT with `put`. */
function stubStore(put: { status: number; body: unknown }) {
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, ...(init ? { init } : {}) });
      const answer =
        init?.method === 'PUT' ? put : { status: 200, body: { name: 'weasel', hash: 'h1', emits: true, definition: THEME_SOURCES.weasel } };
      return new Response(JSON.stringify(answer.body), { status: answer.status });
    }),
  );
  return calls;
}

async function editFontBase(value: string) {
  const font = row(vars(), 'font');
  const base = font.getByRole('textbox', { name: 'font base' });
  act(() => {
    fireEvent.change(base, { target: { value } });
    fireEvent.blur(base);
  });
  await flush();
  return font;
}

function trial(name: string) {
  return within(screen.getByRole('region', { name: `Trial X > ${name}` }));
}

/** The lab's CSS Vars panel, which follows the focused trial. */
function vars() {
  return within(screen.getByRole('region', { name: 'CSS Vars' }));
}

async function openTrial(name: string, hello: FromFrame = ready) {
  await waitFor(() => expect(screen.getByRole('region', { name: `Trial X > ${name}` })).toBeInTheDocument());
  const iframe = screen.getByRole('region', { name: `Trial X > ${name}` }).querySelector('iframe.fg-frame-view');
  const link = connectFrame(iframe as HTMLIFrameElement);
  link.frame.send(hello);
  await flush();
  await showVars();
  return { ...link, iframe: iframe as HTMLIFrameElement };
}

/** Presses the header toggle the panel is hidden behind, unless the lab remembers it pressed. */
async function showVars() {
  const toggle = await screen.findByRole('button', { name: 'CSS Vars panel' });
  if (toggle.getAttribute('aria-pressed') !== 'true') fireEvent.click(toggle);
  await waitFor(() => expect(screen.getByRole('region', { name: 'CSS Vars' })).toBeInTheDocument());
}

function row(scope: ReturnType<typeof vars>, name: string) {
  return within(scope.getByRole('group', { name }));
}

/** As `stubStore`, keeping what each PUT writes, with the PUT held until the returned `release` is called. */
function stubHeldStore(put: { status: number; body: unknown } = { status: 200, body: { status: 'saved', hash: 'h2', issues: [], regenerated: true, problems: [] } }) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const held: (() => void)[] = [];
  let file: unknown = THEME_SOURCES.weasel;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, ...(init ? { init } : {}) });
      if (init?.method === 'PUT') {
        await new Promise<void>((resolve) => held.push(resolve));
        if (put.status === 200) file = JSON.parse(String(init.body)).definition;
        return new Response(JSON.stringify(put.body), { status: put.status });
      }
      const stored = { name: 'weasel', hash: 'h1', emits: true, definition: file };
      return new Response(JSON.stringify(url.endsWith('/weasel') ? stored : { themes: [stored] }), { status: 200 });
    }),
  );
  const release = async () => {
    await waitFor(() => expect(held.length).toBeGreaterThan(0));
    await act(async () => held.splice(0).forEach((resolve) => resolve()));
    await flush();
  };
  return { calls, release };
}

function filterTo(name: string) {
  fireEvent.change(vars().getByLabelText('Filter'), { target: { value: name.replace('--wzl-', '') } });
}

/**
 * Opens trials A and B side by side, B focused, with the panel filtered to the one token their tests edit. The filter
 * stays as the focus moves; without it each move mounts a control for every token in the theme.
 */
async function openBoth() {
  const first = await openTrial('A');
  filterTo('--wzl-gray-50');
  // Shift-click in the tree is what opens a second trial; a hash goes into the focused one.
  fireEvent.click(screen.getByRole('radio', { name: 'Tree' }));
  const folder = screen.getByRole('treeitem', { name: /^X/ });
  if (folder.getAttribute('aria-expanded') !== 'true') fireEvent.click(within(folder).getByText('X'));
  fireEvent.click(within(screen.getByRole('treeitem', { name: 'B' })).getByText('B'), { shiftKey: true });
  const second = await openTrial('B');
  await waitFor(() => expect(vars().getByText('X > B')).toBeInTheDocument());
  return { first, second };
}

async function focusTrial(name: string) {
  fireEvent.pointerDown(screen.getByRole('region', { name: `Trial X > ${name}` }));
  await waitFor(() => expect(vars().getByText(`X > ${name}`)).toBeInTheDocument());
}

async function editToken(name: string, value: string) {
  filterTo(name);
  fireEvent.change(row(vars(), name).getByRole('textbox'), { target: { value } });
  await flush();
}

const setsOf = (received: { type: string }[]) => received.filter((m) => m.type === 'vars.set');
type VarsSet = Extract<ToFrame, { type: 'vars.set' }>;

describe('CssVarsPanel', () => {
  it('lists the theme tokens and sends an edit, then its reset, through its trial’s frame', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    expect(trial('A').queryByRole('region', { name: 'CSS Vars' })).toBeNull();
    const panel = vars();
    expect(panel.getByText('X > A')).toBeInTheDocument();
    fireEvent.change(panel.getByLabelText('Filter'), { target: { value: 'gray-50' } });
    expect(panel.queryByRole('group', { name: '--wzl-gray-100' })).toBeNull();
    const token = row(panel, '--wzl-gray-50');
    expect(token.getByRole('textbox')).toHaveValue('#f5f5f6');
    expect(token.queryByRole('button', { name: 'Reset --wzl-gray-50' })).toBeNull();

    fireEvent.change(token.getByRole('textbox'), { target: { value: '#123456' } });
    await flush();
    expect(setsOf(received)).toEqual([{ type: 'vars.set', name: '--wzl-gray-50', value: '#123456' }]);
    expect(received.filter((m) => m.type !== 'vars.set').map((m) => m.type)).toEqual(['init']);
    expect(token.getByRole('textbox')).toHaveValue('#123456');

    fireEvent.click(token.getByRole('button', { name: 'Reset --wzl-gray-50' }));
    await flush();
    expect(setsOf(received).at(-1)).toEqual({ type: 'vars.set', name: '--wzl-gray-50', value: null });
    expect(token.getByRole('textbox')).toHaveValue('#f5f5f6');
  });

  it('shows a whitespace-only override as unset after blur', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    await openTrial('A');
    const panel = vars();
    const filter = panel.getByLabelText('Filter');
    fireEvent.change(filter, { target: { value: 'gray-50' } });
    const token = panel.getByRole('group', { name: '--wzl-gray-50' });
    const field = within(token).getByRole('textbox');
    act(() => field.focus());
    fireEvent.change(field, { target: { value: ' ' } });
    act(() => filter.focus());
    await flush();
    expect(field).toHaveValue('');
    expect(token).toHaveAttribute('data-unset');
  });

  it('shows a token the frame has not reported at the value the theme gives it under the trial’s globals', async () => {
    location.hash = '#/x--a';
    const mode = { label: 'Mode', default: 'light', options: [{ value: 'light', label: 'Light' }] };
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" config={{ globals: { mode } }} storage={createMemoryAdapter()} />);
    await openTrial('A');
    const panel = vars();
    fireEvent.change(panel.getByLabelText('Filter'), { target: { value: 'secondary-base' } });
    // Teal in light mode; the manifest's default is dark mode's amber.
    expect(row(panel, '--wzl-secondary-base').getByRole('textbox')).toHaveValue('#3ee1cb');
  });

  it('regenerates every step of a theme scale from a new base, with the theme’s own rule', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    const font = row(vars(), 'font');
    const base = font.getByRole('textbox', { name: 'font base' });
    expect(base).toHaveValue(String(fontBase));
    expect(font.getByRole('slider', { name: '--wzl-font-size-2xs' })).toHaveAttribute('aria-valuetext', expect.stringMatching(/px$/));

    act(() => {
      fireEvent.change(base, { target: { value: String(editedBase) } });
      fireEvent.blur(base);
    });
    await flush();
    const sets = setsOf(received) as Extract<ToFrame, { type: 'vars.set' }>[];
    expect(Object.fromEntries(sets.map((m) => [m.name, m.value]))).toEqual(
      Object.fromEntries(fontSteps.map((step, i) => [`--wzl-font-size-${step}`, `${Math.round(editedBase * fontFactors[i])}px`])),
    );
    expect(font.getByRole('textbox', { name: 'font base' })).toHaveValue(String(editedBase));

    fireEvent.click(font.getByRole('button', { name: 'Reset font' }));
    await flush();
    expect(font.getByRole('textbox', { name: 'font base' })).toHaveValue(String(fontBase));
  });

  it('reads the scales again only when the tokens or their overrides change', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    await openTrial('A');
    const before = vi.mocked(scalesFor).mock.calls.length;
    fireEvent.click(vars().getByRole('button', { name: 'Motion' }));
    await flush();
    expect(vars().queryByRole('group', { name: '--wzl-motion-fast' })).toBeNull();
    expect(vi.mocked(scalesFor).mock.calls.length).toBe(before);
  });

  it('keeps a scale’s base and rule while a filter lets through only some of its steps', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    await openTrial('A');
    fireEvent.change(vars().getByLabelText('Filter'), { target: { value: 'font-size-sm' } });
    const font = row(vars(), 'font');
    expect(font.getByRole('textbox', { name: 'font base' })).toHaveValue(String(fontBase));
    expect(font.getByRole('textbox', { name: '--wzl-font-size-sm value' })).toBeInTheDocument();
    expect(font.queryByRole('textbox', { name: '--wzl-font-size-md value' })).toBeNull();
  });

  it('resets every step of a scale from its group’s reset, those a filter hides too', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    await editFontBase(String(editedBase));
    fireEvent.change(vars().getByLabelText('Filter'), { target: { value: 'font-size-md' } });
    fireEvent.click(row(vars(), 'font').getByRole('button', { name: 'Reset font' }));
    await flush();
    const cleared = (setsOf(received) as VarsSet[]).filter((m) => m.value === null);
    expect(cleared.map((m) => m.name).sort()).toEqual(fontSteps.map((s) => `--wzl-font-size-${s}`).sort());
  });

  it('keeps a token a value filter matched listed while its value is typed over, until the filter changes', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    await openTrial('A');
    const filter = (value: string) => fireEvent.change(vars().getByLabelText('Filter'), { target: { value } });
    filter('#f5f5f6');
    const field = row(vars(), '--wzl-gray-50').getByRole('textbox');
    fireEvent.change(field, { target: { value: '#12' } });
    await flush();
    expect(row(vars(), '--wzl-gray-50').getByRole('textbox')).toBe(field);
    expect(field).toHaveValue('#12');
    filter('#f5f5f');
    expect(vars().queryByRole('group', { name: '--wzl-gray-50' })).toBeNull();
  });

  it('keeps a step under its slider while a drag takes it off the value the filter matched', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    fireEvent.change(vars().getByLabelText('Filter'), { target: { value: '16px' } });
    const slider = row(vars(), 'space').getByRole('slider', { name: '--wzl-space-8' });
    slider.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 24);
    fireEvent.pointerDown(slider, { clientX: 500, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 12, pointerId: 1 });
    await flush();
    fireEvent.pointerMove(document, { clientX: 250, clientY: 12, pointerId: 1 });
    await flush();
    expect(row(vars(), 'space').getByRole('slider', { name: '--wzl-space-8' })).toBe(slider);
    fireEvent.pointerUp(document, { clientX: 250, clientY: 12, pointerId: 1 });
    await flush();
    expect((setsOf(received) as VarsSet[]).at(-1)).toMatchObject({ name: '--wzl-space-8', value: expect.stringMatching(/px$/) });
  });

  it('offers a save for a drag only once it is released', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    const slider = row(vars(), 'space').getByRole('slider', { name: '--wzl-space-8' });
    slider.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 24);
    fireEvent.pointerDown(slider, { clientX: 500, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 12, pointerId: 1 });
    await flush();
    expect(setsOf(received).length).toBeGreaterThan(0);
    expect(vars().queryByRole('button', { name: 'Save to theme' })).toBeNull();
    fireEvent.pointerUp(document, { clientX: 300, clientY: 12, pointerId: 1 });
    await flush();
    expect(vars().getByRole('button', { name: 'Save to theme' })).toBeEnabled();
  });

  it('files the theme’s tokens into collapsible sections, with the gray ramp as one row of swatches', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    await openTrial('A');
    const color = within(vars().getByRole('region', { name: 'Color' }));
    expect(within(color.getByRole('group', { name: 'gray' })).getAllByRole('button')).toHaveLength(10);
    expect(vars().getByRole('region', { name: 'Motion' })).toBeInTheDocument();
    fireEvent.click(vars().getByRole('button', { name: 'Motion' }));
    expect(vars().queryByRole('group', { name: '--wzl-motion-fast' })).toBeNull();
  });

  it('lists the vars the story’s frame reports, with a color input for a color', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { frame, received } = await openTrial('A');
    const panel = vars();
    fireEvent.click(panel.getByRole('radio', { name: 'Story' }));
    frame.send({
      type: 'vars',
      vars: [
        { name: '--gap', value: '4px', overridden: false, used: true },
        { name: '--ink', value: 'rgb(255, 0, 0)', overridden: false, used: true },
      ],
    });
    await flush();
    const gap = row(panel, '--gap');
    expect(gap.getByRole('textbox')).toHaveValue('4');
    expect(gap.queryByLabelText(/color/i)).toBeNull();
    const ink = row(panel, '--ink');
    const swatch = ink.getByLabelText(/color/i);
    expect(swatch).toHaveValue('#ff0000');
    fireEvent.change(swatch, { target: { value: '#00ff00' } });
    await flush();
    expect(setsOf(received)).toEqual([{ type: 'vars.set', name: '--ink', value: '#00ff00' }]);
  });

  it('lists only the vars the story uses until asked for the rest', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { frame } = await openTrial('A');
    const panel = vars();
    fireEvent.click(panel.getByRole('radio', { name: 'Story' }));
    frame.send({
      type: 'vars',
      vars: [
        { name: '--gap', value: '4px', overridden: false, used: true },
        { name: '--noise', value: '1px', overridden: false, used: false },
      ],
    });
    await flush();
    expect(panel.queryByRole('group', { name: '--gap' })).toBeInTheDocument();
    expect(panel.queryByRole('group', { name: '--noise' })).toBeNull();
    fireEvent.click(panel.getByRole('checkbox', { name: 'Show variables the story doesn’t use' }));
    await flush();
    expect(panel.queryByRole('group', { name: '--noise' })).toBeInTheDocument();
  });

  it('follows the focused trial, keeping each trial’s overrides to it and sending them again when its frame reloads', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const first = await openTrial('A');
    // Shift-click in the tree is what opens a second trial; a hash goes into the focused one.
    fireEvent.click(screen.getByRole('radio', { name: 'Tree' }));
    const folder = screen.getByRole('treeitem', { name: /^X/ });
    if (folder.getAttribute('aria-expanded') !== 'true') fireEvent.click(within(folder).getByText('X'));
    fireEvent.click(within(screen.getByRole('treeitem', { name: 'B' })).getByText('B'), { shiftKey: true });
    const second = await openTrial('B');
    await waitFor(() => expect(vars().getByText('X > B')).toBeInTheDocument());

    fireEvent.pointerDown(screen.getByRole('region', { name: 'Trial X > A' }));
    await waitFor(() => expect(vars().getByText('X > A')).toBeInTheDocument());
    fireEvent.change(vars().getByLabelText('Filter'), { target: { value: 'gray-50' } });
    fireEvent.change(row(vars(), '--wzl-gray-50').getByRole('textbox'), { target: { value: 'red' } });
    await flush();
    expect(setsOf(first.received)).toEqual([{ type: 'vars.set', name: '--wzl-gray-50', value: 'red' }]);
    expect(setsOf(second.received)).toEqual([]);

    fireEvent.pointerDown(screen.getByRole('region', { name: 'Trial X > B' }));
    await waitFor(() => expect(vars().getByText('X > B')).toBeInTheDocument());
    expect(row(vars(), '--wzl-gray-50').getByRole('textbox')).toHaveValue('#f5f5f6');

    const again = connectFrame(first.iframe);
    again.frame.send(ready);
    await flush();
    expect(again.received.map((m) => m.type)).toEqual(['vars.set', 'init']);
    expect(again.received[0]).toEqual({ type: 'vars.set', name: '--wzl-gray-50', value: 'red' });
  });

  it('clears what a save wrote from the trial it was saved from, though another is focused when it lands', async () => {
    location.hash = '#/x--a';
    const { release } = stubHeldStore();
    renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { first, second } = await openBoth();
    await editToken('--wzl-gray-50', '#222222');
    await focusTrial('A');
    await editToken('--wzl-gray-50', '#111111');

    fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
    await focusTrial('B');
    expect(vars().getByRole('button', { name: 'Save to theme' })).toBeEnabled();
    await release();

    expect(row(vars(), '--wzl-gray-50').getByRole('textbox')).toHaveValue('#222222');
    expect(setsOf(second.received).at(-1)).toEqual({ type: 'vars.set', name: '--wzl-gray-50', value: '#222222' });
    expect(setsOf(first.received).at(-1)).toEqual({ type: 'vars.set', name: '--wzl-gray-50', value: null });
    await focusTrial('A');
    expect(vars().queryByRole('button', { name: 'Save to theme' })).toBeNull();
  });

  for (const [name, from, to] of [
    ['Density', 'comfortable', 'compact'],
    ['Theme', 'weasel', 'unfiled'],
  ] as const) {
    for (const focused of ['A', 'B'] as const) {
      it(`keeps saved edits in a trial whose ${name.toLowerCase()} changed mid-save, with trial ${focused} focused as it lands`, async () => {
        location.hash = '#/x--a';
        const { release } = stubHeldStore();
        const option = (value: string) => ({ value, label: value });
        const config = {
          globals: {
            density: { label: 'Density', default: 'comfortable', options: ['compact', 'comfortable'].map(option) },
            theme: { label: 'Theme', default: 'weasel', options: ['weasel', 'unfiled'].map(option) },
          },
          trialTheme: (globals: Readonly<Record<string, unknown>>) => String(globals.theme),
        };
        renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" config={config} storage={createMemoryAdapter()} />);
        const { first } = await openBoth();
        const choose = async (value: string) => {
          fireEvent.click(within(screen.getByRole('toolbar', { name: 'Globals' })).getByRole('button', { name: new RegExp(name) }));
          fireEvent.click(within(await screen.findByRole('listbox')).getByRole('option', { name: value }));
          await flush();
        };
        await focusTrial('A');
        await editToken('--wzl-gray-50', '#111111');
        fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
        await focusTrial(focused);
        await choose(to);
        await release();
        expect(setsOf(first.received)).toEqual([{ type: 'vars.set', name: '--wzl-gray-50', value: '#111111' }]);

        await focusTrial('A');
        expect(row(vars(), '--wzl-gray-50').getByRole('textbox')).toHaveValue('#111111');
        expect(vars().queryByRole('status')).toBeNull();
        await choose(from);
        expect(vars().getByRole('status')).toHaveTextContent('Saved to the weasel theme. The edits stay in the trial, since it changed theme or globals');
      });
    }
  }

  for (const [put, said] of [
    [{ status: 409, body: { status: 'conflict', hash: 'h9' } }, 'changed on disk'],
    [{ status: 200, body: { status: 'saved', hash: 'h2', issues: [], regenerated: false, problems: ['tsc failed'] } }, 'not regenerated'],
  ] as const) {
    it(`reports a save that lands while another trial is focused when its trial is shown again: ${said}`, async () => {
      location.hash = '#/x--a';
      const { release } = stubHeldStore(put);
      renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
      await openBoth();
      await focusTrial('A');
      await editToken('--wzl-gray-50', '#111111');
      fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
      await focusTrial('B');
      await release();
      await focusTrial('A');
      expect(vars().getByRole('alert')).toHaveTextContent(said);
    });
  }

  it('keeps a save in flight with its trial, so returning to it mid-save offers no second save', async () => {
    location.hash = '#/x--a';
    const { calls, release } = stubHeldStore();
    renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    await openBoth();
    await focusTrial('A');
    await editToken('--wzl-gray-50', '#111111');
    fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
    await waitFor(() => expect(calls.some((c) => c.init?.method === 'PUT')).toBe(true));
    await focusTrial('B');
    await focusTrial('A');
    expect(vars().getByRole('button', { name: 'Save to theme' })).toBeDisabled();
    await release();
  });

  it('keeps an edit made while a save is in flight, to a token or a scale the save wrote', async () => {
    location.hash = '#/x--a';
    const { release } = stubHeldStore();
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    await editFontBase(String(editedBase));
    await editToken('--wzl-gray-50', '#111111');

    fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
    await editToken('--wzl-gray-50', '#333333');
    fireEvent.change(vars().getByLabelText('Filter'), { target: { value: '' } });
    await editFontBase(String(editedBase + 1));
    await release();

    expect(row(vars(), 'font').getByRole('textbox', { name: 'font base' })).toHaveValue(String(editedBase + 1));
    expect((setsOf(received) as VarsSet[]).some((m) => m.value === null)).toBe(false);
    await editToken('--wzl-gray-50', '#333333');
    expect(row(vars(), '--wzl-gray-50').getByRole('textbox')).toHaveValue('#333333');
    expect(vars().getByRole('button', { name: 'Save to theme' })).toBeInTheDocument();
  });

  it('leaves a closed trial’s records deleted when its save lands after', async () => {
    location.hash = '#/x--a';
    const { calls, release } = stubHeldStore();
    const storage = createMemoryAdapter();
    renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" storage={storage} />);
    await openBoth();
    await focusTrial('A');
    await editToken('--wzl-gray-50', '#111111');
    const kept = () => JSON.stringify(storage.listSync?.('')).includes('fg-css-overrides');
    await waitFor(() => expect(kept()).toBe(true), { timeout: 5000 });
    fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
    await waitFor(() => expect(calls.some((c) => c.init?.method === 'PUT')).toBe(true));
    fireEvent.click(trial('A').getByRole('button', { name: /close/i }));
    await waitFor(() => expect(kept()).toBe(false), { timeout: 5000 });
    await release();
    // Past labkit's wait before it writes.
    await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
    expect(kept()).toBe(false);
  });

  it('keeps every step of a scale edited while a save is in flight, those that round alike at both bases too', async () => {
    location.hash = '#/x--a';
    const { calls, release } = stubHeldStore();
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    // 0.77 of either rounds to 12px.
    await editFontBase('15.2');
    fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
    await editFontBase('16');
    await release();
    expect((setsOf(received) as VarsSet[]).some((m) => m.value === null)).toBe(false);

    fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
    await release();
    const put = calls.filter((c) => c.init?.method === 'PUT').at(-1);
    const { definition } = JSON.parse(String(put?.init?.body));
    expect(definition.seeds['ui-base'].comfortable).toBe(16);
    expect(Object.keys(definition.pins).filter((name) => fontSteps.some((step) => name === `font-size-${step}`))).toEqual([]);
  });

  it('saves a font base edit into the current density’s seed, then drops the overrides the theme now carries', async () => {
    location.hash = '#/x--a';
    const calls = stubStore({ status: 200, body: { status: 'saved', hash: 'h2', issues: [], regenerated: true, problems: [] } });
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    await editFontBase(String(editedBase));

    fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
    await waitFor(() => expect(vars().getByRole('status')).toHaveTextContent('Saved to the weasel theme.'));
    const put = calls.find((c) => c.init?.method === 'PUT');
    expect(put?.url).toMatch(/\/__theme\/weasel$/);
    const body = JSON.parse(String(put?.init?.body));
    expect(body.hash).toBe('h1');
    expect(body.definition.seeds['ui-base']).toEqual({ ...uiBase, comfortable: editedBase });
    expect(body.definition.scales['font-size'].base).toBe('{seeds.ui-base}');

    await flush();
    const cleared = (setsOf(received) as VarsSet[]).filter((m) => m.value === null);
    expect(cleared.map((m) => m.name).sort()).toEqual(
      fontSteps.map((step) => `--wzl-font-size-${step}`).sort(),
    );
    expect(vars().queryByRole('button', { name: 'Save to theme' })).toBeNull();
    expect(row(vars(), 'font').getByRole('textbox', { name: 'font base' })).toHaveValue(String(editedBase));
  });

  it('saves a scale edit and pins over it a step edited by hand after it', async () => {
    location.hash = '#/x--a';
    const calls = stubStore({ status: 200, body: { status: 'saved', hash: 'h2', issues: [], regenerated: true, problems: [] } });
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    await editFontBase(String(editedBase));
    const step = `--wzl-font-size-${fontSteps[0]}`;
    const field = row(vars(), 'font').getByRole('textbox', { name: `${step} value` });
    act(() => {
      fireEvent.change(field, { target: { value: '19' } });
      fireEvent.blur(field);
    });
    await flush();

    fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
    await waitFor(() => expect(vars().getByRole('status')).toHaveTextContent('Saved to the weasel theme.'));
    const body = JSON.parse(String(calls.find((c) => c.init?.method === 'PUT')?.init?.body));
    expect(body.definition.seeds['ui-base']).toEqual({ ...uiBase, comfortable: editedBase });
    expect(derive(body.definition).tokens[step.replace('--wzl-', '')]?.value).toBe('19px');

    await flush();
    const cleared = (setsOf(received) as VarsSet[]).filter((m) => m.value === null);
    expect(cleared.map((m) => m.name).sort()).toEqual(fontSteps.map((s) => `--wzl-font-size-${s}`).sort());
  });

  it('offers no save for a scale edit with a step reset, names it and its steps, and pins none of them', async () => {
    location.hash = '#/x--a';
    const calls = stubStore({ status: 200, body: { status: 'saved', hash: 'h2', issues: [], regenerated: true, problems: [] } });
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    await openTrial('A');
    await editFontBase(String(editedBase));
    const step = `--wzl-font-size-${fontSteps[0]}`;
    fireEvent.click(row(vars(), step).getByRole('button', { name: `Reset ${step}` }));
    await flush();

    expect(vars().queryByRole('button', { name: 'Save to theme' })).toBeNull();
    const left = vars().getByRole('list', { name: 'Not saved' });
    expect(left).toHaveTextContent('font-size scale');
    expect(left).toHaveTextContent('reset or emptied');
    expect(left).toHaveTextContent(`--wzl-font-size-${fontSteps[1]}`);
    expect(calls.some((c) => c.init?.method === 'PUT')).toBe(false);
  });

  it('saves a token edited by hand where the theme writes its value out, and pins one it derives', async () => {
    location.hash = '#/x--a';
    const calls = stubStore({ status: 200, body: { status: 'saved', hash: 'h2', issues: [], regenerated: true, problems: [] } });
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    const edit = async (name: string, value: string) => {
      fireEvent.change(vars().getByLabelText('Filter'), { target: { value: name.replace('--wzl-', '') } });
      fireEvent.change(row(vars(), name).getByRole('textbox'), { target: { value } });
      await flush();
    };
    await edit('--wzl-surface-sunken', '#101010');
    await edit('--wzl-gray-50', '#123456');

    fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
    await waitFor(() => expect(vars().getByRole('status')).toHaveTextContent('Saved to the weasel theme.'));
    const body = JSON.parse(String(calls.find((c) => c.init?.method === 'PUT')?.init?.body));
    expect(body.definition.pins['gray-50']).toEqual({ ...(weasel.pins?.['gray-50'] as object), value: '#123456' });
    expect(body.definition.semantics['surface-sunken']).toEqual(weasel.semantics?.['surface-sunken']);
    expect(derive(body.definition).tokens['surface-sunken']?.value).toBe('#101010');

    await flush();
    const cleared = (setsOf(received) as VarsSet[]).filter((m) => m.value === null);
    expect(cleared.map((m) => m.name).sort()).toEqual(['--wzl-gray-50', '--wzl-surface-sunken']);
    expect(vars().queryByRole('button', { name: 'Save to theme' })).toBeNull();
  });

  it('saves a token that differs by mode into the branch the OS scheme picks while the trial’s mode is Auto', async () => {
    location.hash = '#/x--a';
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('light'),
      addEventListener() {},
      removeEventListener() {},
    }));
    const calls = stubStore({ status: 200, body: { status: 'saved', hash: 'h2', issues: [], regenerated: true, problems: [] } });
    const mode = { label: 'Mode', default: 'auto', options: ['auto', 'light', 'dark'].map((value) => ({ value, label: value })) };
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" config={{ globals: { mode } }} storage={createMemoryAdapter()} />);
    await openTrial('A');
    fireEvent.change(vars().getByLabelText('Filter'), { target: { value: 'accent-strong' } });
    fireEvent.change(row(vars(), '--wzl-accent-strong').getByRole('textbox'), { target: { value: '#123456' } });
    await flush();

    fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
    await waitFor(() => expect(vars().getByRole('status')).toHaveTextContent('Saved to the weasel theme.'));
    const body = JSON.parse(String(calls.find((c) => c.init?.method === 'PUT')?.init?.body));
    const pin = weasel.pins?.['accent-strong'] as unknown as { dark: object; light: object };
    expect(body.definition.pins['accent-strong']).toEqual({ ...pin, light: { ...pin.light, value: '#123456' } });
  });

  it('saves into the branch the story’s own globals pick, over the lab’s', async () => {
    location.hash = '#/x--a';
    const calls = stubStore({ status: 200, body: { status: 'saved', hash: 'h2', issues: [], regenerated: true, problems: [] } });
    const density = { label: 'Density', default: 'comfortable', options: ['compact', 'comfortable'].map((value) => ({ value, label: value })) };
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" config={{ globals: { density } }} storage={createMemoryAdapter()} />);
    await openTrial('A', { ...ready, globals: { density: 'compact' } });
    await editFontBase('16');

    fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
    await waitFor(() => expect(vars().getByRole('status')).toHaveTextContent('Saved to the weasel theme.'));
    const body = JSON.parse(String(calls.find((c) => c.init?.method === 'PUT')?.init?.body));
    expect(body.definition.seeds['ui-base']).toEqual({ ...uiBase, compact: 16 });
  });

  it('offers no save while the trial shows a theme with no definition file, and says so', async () => {
    location.hash = '#/x--a';
    const theme = { label: 'Theme', default: 'unfiled', options: ['weasel', 'unfiled'].map((value) => ({ value, label: value })) };
    const config = { globals: { theme }, trialTheme: (globals: Readonly<Record<string, unknown>>) => String(globals.theme) };
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" config={config} storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    expect(vars().queryByText('This theme has no file to save to.')).toBeNull();
    await editToken('--wzl-gray-50', '#111111');
    expect(setsOf(received)).toHaveLength(1);
    expect(vars().queryByRole('button', { name: 'Save to theme' })).toBeNull();
    expect(vars().getByText('This theme has no file to save to.')).toBeInTheDocument();
  });

  it('reports a file changed on disk and keeps the edit', async () => {
    location.hash = '#/x--a';
    stubStore({ status: 409, body: { status: 'conflict', hash: 'h9' } });
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    const font = await editFontBase(String(editedBase));

    fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
    await waitFor(() => expect(vars().getByRole('alert')).toHaveTextContent('changed on disk'));
    expect((setsOf(received) as VarsSet[]).some((m) => m.value === null)).toBe(false);
    expect(font.getByRole('textbox', { name: 'font base' })).toHaveValue(String(editedBase));
    expect(vars().getByRole('button', { name: 'Save to theme' })).toBeInTheDocument();
  });
});

describe('CssVarsPanel history', () => {
  const step = (name: 'Undo' | 'Redo') => vars().getByRole('button', { name });
  /** The gray-50 row, which the panel shows on its own only once filtered to. */
  const gray50 = () => {
    fireEvent.change(vars().getByLabelText('Filter'), { target: { value: 'gray-50' } });
    return row(vars(), '--wzl-gray-50');
  };

  it('takes a token edit back and puts it forward again, telling the frame each time', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    expect(step('Undo')).toBeDisabled();
    const token = gray50();
    fireEvent.change(token.getByRole('textbox'), { target: { value: '#123456' } });
    await flush();
    expect(step('Redo')).toBeDisabled();

    fireEvent.click(step('Undo'));
    await flush();
    expect(setsOf(received).at(-1)).toEqual({ type: 'vars.set', name: '--wzl-gray-50', value: null });
    expect(token.getByRole('textbox')).toHaveValue('#f5f5f6');
    expect(step('Undo')).toBeDisabled();

    fireEvent.click(step('Redo'));
    await flush();
    expect(setsOf(received).at(-1)).toEqual({ type: 'vars.set', name: '--wzl-gray-50', value: '#123456' });
    expect(token.getByRole('textbox')).toHaveValue('#123456');
  });

  it('takes a scale edit back as one step, every token and the base with it', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    const { received } = await openTrial('A');
    const font = await editFontBase(String(editedBase));
    const before = setsOf(received).length;

    fireEvent.click(step('Undo'));
    await flush();
    const undone = setsOf(received).slice(before) as VarsSet[];
    expect(undone.map((m) => m.name).sort()).toEqual(fontSteps.map((s) => `--wzl-font-size-${s}`).sort());
    expect(undone.every((m) => m.value === null)).toBe(true);
    expect(font.getByRole('textbox', { name: 'font base' })).toHaveValue(String(fontBase));
    expect(step('Undo')).toBeDisabled();

    fireEvent.click(step('Redo'));
    await flush();
    expect(font.getByRole('textbox', { name: 'font base' })).toHaveValue(String(editedBase));
  });

  it('steps back on Mod+Z pressed in the panel, and leaves the filter’s own undo alone', async () => {
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    await openTrial('A');
    const token = gray50();
    fireEvent.change(token.getByRole('textbox'), { target: { value: '#123456' } });
    await flush();

    fireEvent.keyDown(vars().getByLabelText('Filter'), { key: 'z', ctrlKey: true });
    expect(token.getByRole('textbox')).toHaveValue('#123456');
    fireEvent.keyDown(token.getByRole('textbox'), { key: 'z', ctrlKey: true });
    await flush();
    expect(token.getByRole('textbox')).toHaveValue('#f5f5f6');
  });

  it('keeps the steps with the trial across a reload', async () => {
    location.hash = '#/x--a';
    const storage = createMemoryAdapter();
    const first = renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={storage} />);
    await openTrial('A');
    fireEvent.change(gray50().getByRole('textbox'), { target: { value: '#123456' } });
    // labkit saves a trial's state a moment after it changes.
    await waitFor(() => expect(JSON.stringify(storage.listSync?.(''))).toContain('fg.vars.swap'), { timeout: 5000 });
    first.unmount();

    history.replaceState(null, '', '/');
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={storage} />);
    await openTrial('A');
    const token = gray50();
    expect(token.getByRole('textbox')).toHaveValue('#123456');
    fireEvent.click(step('Undo'));
    await flush();
    expect(token.getByRole('textbox')).toHaveValue('#f5f5f6');
  });

  it('forgets the steps once a scale is saved into the theme', async () => {
    stubStore({ status: 200, body: { hash: 'h2', regenerated: true, problems: [] } });
    location.hash = '#/x--a';
    renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    await openTrial('A');
    await editFontBase(String(editedBase));
    expect(step('Undo')).toBeEnabled();
    fireEvent.click(vars().getByRole('button', { name: 'Save to theme' }));
    await waitFor(() => expect(vars().getByRole('status')).toHaveTextContent('Saved'));
    expect(step('Undo')).toBeDisabled();
  });
});
