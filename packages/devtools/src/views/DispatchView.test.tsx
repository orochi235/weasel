/** The Dispatch tab against a page it does not have: a client whose answers the test writes. */
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import type { DevtoolsArea } from '../protocol';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import type { DevtoolsClient } from '../client';
import { bareDragSelect, nothingMatched } from './FallthroughDiagram.fixtures';
import { DispatchView } from './DispatchView';

afterEach(cleanup);

function fakePage(answer: () => Promise<unknown>) {
  const listeners = new Set<(rootId: string, areas: DevtoolsArea[]) => void>();
  let subscribes = 0;
  const client = {
    onChanged: (l: (rootId: string, areas: DevtoolsArea[]) => void) => {
      subscribes++;
      listeners.add(l);
      return () => listeners.delete(l);
    },
    request: answer,
  } as unknown as DevtoolsClient;
  return { client, listeners, subscribes: () => subscribes };
}

describe('<DispatchView>', () => {
  it('shows why the trace could not be read', async () => {
    const page = fakePage(() => Promise.reject(new Error('no canvas r')));
    renderWithIcons(<DispatchView client={page.client} rootId="r" />);
    expect(await screen.findByText('no canvas r')).toBeTruthy();
  });

  it('subscribes to change notices once, not once per render', async () => {
    const page = fakePage(async () => ({ entries: [], cursor: 0, live: null }));
    renderWithIcons(<DispatchView client={page.client} rootId="r" />);
    fireEvent.click(await screen.findByRole('switch', { name: 'coords' }));
    fireEvent.click(screen.getByRole('switch', { name: 'coords' }));
    expect(page.subscribes()).toBe(1);
    expect(page.listeners.size).toBe(1);
  });

  it('shows one outcome alone on Alt-click, and both on a second', async () => {
    const page = fakePage(async () => ({ entries: [], cursor: 0, live: null }));
    renderWithIcons(<DispatchView client={page.client} rootId="r" />);
    const filter = async (name: string) => screen.findByRole('button', { name });
    fireEvent.click(await filter('unhandled'));
    expect((await filter('handled')).getAttribute('aria-pressed')).toBe('true');
    expect((await filter('unhandled')).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(await filter('unhandled'), { altKey: true });
    expect((await filter('handled')).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(await filter('unhandled'), { altKey: true });
    expect((await filter('handled')).getAttribute('aria-pressed')).toBe('true');
    expect((await filter('unhandled')).getAttribute('aria-pressed')).toBe('true');
  });

  it('clears the coord rows along with the trace, and offers to when only coord rows are shown', async () => {
    const coord = { ts: 0, clientX: 3, clientY: 4, view: null, world: { x: 3, y: 4 }, fallback: true };
    const page = fakePage((async (_root: string, m: { coordCursor?: number }) => ({
      entries: [], cursor: 0, live: null,
      ...(m.coordCursor !== undefined ? { coords: { entries: m.coordCursor === 0 ? [coord] : [], cursor: 1 } } : {}),
    })) as () => Promise<unknown>);
    renderWithIcons(<DispatchView client={page.client} rootId="r" />);
    fireEvent.click(await screen.findByRole('switch', { name: 'coords' }));
    expect(await screen.findByText('fallback')).toBeTruthy();
    const clear = screen.getByRole('button', { name: 'Clear' });
    expect(clear.hasAttribute('disabled') || clear.getAttribute('aria-disabled') === 'true').toBe(false);
    fireEvent.click(clear);
    expect(await screen.findByText('No conversions recorded yet.')).toBeTruthy();
  });

  it('folds notices that arrive during a read into one read after it', async () => {
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    let asked = 0;
    const page = fakePage(async () => { asked++; await held; return { entries: [], cursor: 0, live: null }; });
    renderWithIcons(<DispatchView client={page.client} rootId="r" />);
    await waitFor(() => expect(asked).toBe(1));
    for (let i = 0; i < 20; i++) for (const l of page.listeners) l('r', ['trace']);
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(asked).toBe(1);
    await act(async () => { release(); await new Promise((r) => setTimeout(r, 0)); });
    expect(asked).toBe(2);
  });
  it('drops the records a read in flight brings back once Clear is pressed', async () => {
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    const ring: unknown[] = [{ ...bareDragSelect, fired: 'first-action' }, { ...bareDragSelect, fired: 'stale-action' }];
    const page = fakePage((async (_root: string, m: { cursor: number }) => {
      if (m.cursor > 0) await held;
      return { entries: ring.slice(m.cursor, m.cursor + 1), cursor: m.cursor + 1, live: null };
    }) as () => Promise<unknown>);
    renderWithIcons(<DispatchView client={page.client} rootId="r" />);
    expect(await screen.findByText('first-action')).toBeTruthy();
    await act(async () => { for (const l of page.listeners) l('r', ['trace']); await new Promise((r) => setTimeout(r, 0)); });
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await act(async () => { release(); await new Promise((r) => setTimeout(r, 0)); });
    expect(screen.queryByText('stale-action')).toBeNull();
    expect(screen.queryByText('first-action')).toBeNull();
  });
  /** A canvas ring the test pushes to. A read takes its slice when the test lets it, so input can land while it is on
   *  its way; a read past the end, which only asks where the ring stands, is answered at once. */
  function ringPage() {
    const ring: unknown[] = [];
    let gate: Promise<void> | null = null;
    let open = (): void => {};
    const page = fakePage((async (_root: string, m: { cursor: number }) => {
      if (m.cursor === Number.MAX_SAFE_INTEGER) return { entries: [], cursor: ring.length, live: null };
      if (gate) await gate;
      return { entries: ring.slice(m.cursor), cursor: ring.length, live: null };
    }) as () => Promise<unknown>);
    const push = (fired: string) => ring.push({ ...bareDragSelect, fired });
    const hold = () => { gate = new Promise((r) => { open = r; }); };
    const release = async () => { gate = null; await act(async () => { open(); await new Promise((r) => setTimeout(r, 0)); }); };
    const announce = async () => act(async () => { for (const l of page.listeners) l('r', ['trace']); await new Promise((r) => setTimeout(r, 0)); });
    return { ...page, push, hold, release, announce };
  }

  it('keeps input made after Clear that a read in flight at the press brings back', async () => {
    const page = ringPage();
    page.push('before-action');
    renderWithIcons(<DispatchView client={page.client} rootId="r" />);
    await page.announce();
    expect(await screen.findByText('before-action')).toBeTruthy();
    page.push('unread-action');
    page.hold();
    await page.announce();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    page.push('after-action');
    await page.release();
    expect(await screen.findByText('after-action')).toBeTruthy();
    expect(screen.queryByText('unread-action')).toBeNull();
    expect(screen.queryByText('before-action')).toBeNull();
  });

  it('keeps out input recorded before Clear that no read had brought back yet', async () => {
    const page = ringPage();
    page.push('before-action');
    renderWithIcons(<DispatchView client={page.client} rootId="r" />);
    await page.announce();
    expect(await screen.findByText('before-action')).toBeTruthy();
    page.push('unread-action');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    await page.announce();
    expect(screen.queryByText('unread-action')).toBeNull();
    page.push('after-action');
    await page.announce();
    expect(await screen.findByText('after-action')).toBeTruthy();
    expect(screen.queryByText('unread-action')).toBeNull();
  });

  describe('with Clear waiting on the canvas', () => {
    const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    const clearButton = () => screen.getByRole('button', { name: 'Clear' });

    /** A page of one record and the coord records the test pushes, whose answers to Clear the test settles by hand. */
    function heldTail(fired: string) {
      const ring: unknown[] = [{ ...bareDragSelect, fired }];
      const coords: unknown[] = [];
      const tails: { resolve(v: unknown): void; reject(e: Error): void }[] = [];
      let gate: Promise<void> | null = null;
      const page = fakePage((async (_root: string, m: { cursor: number; coordCursor?: number }) => {
        if (m.cursor === Number.MAX_SAFE_INTEGER) return new Promise((resolve, reject) => { tails.push({ resolve, reject }); });
        const answer = {
          entries: ring.slice(m.cursor), cursor: ring.length, live: null,
          ...(m.coordCursor !== undefined ? { coords: { entries: coords.slice(m.coordCursor), cursor: coords.length } } : {}),
        };
        if (gate) await gate;
        return answer;
      }) as () => Promise<unknown>);
      const convert = (x: number) => coords.push({ ts: 0, clientX: x, clientY: 0, view: null, world: { x, y: 0 }, fallback: true });
      const announce = async () => { for (const l of page.listeners) l('r', ['trace']); await settle(); };
      const hold = () => { let open!: () => void; gate = new Promise((r) => { open = r; }); return () => { gate = null; open(); }; };
      return { ...page, ring, tails, convert, announce, hold };
    }

    it('keeps every row and says why when the canvas refuses, a read in flight or not', async () => {
      const page = heldTail('first-action');
      renderWithIcons(<DispatchView client={page.client} rootId="r" />);
      await screen.findByText('first-action');
      page.ring.push({ ...bareDragSelect, fired: 'second-action' });
      const release = page.hold();
      await page.announce();
      fireEvent.click(clearButton());
      page.tails[0]!.reject(new Error('port closed'));
      await settle();
      release();
      await settle();
      await page.announce();
      expect(screen.getByRole('alert').textContent).toContain('port closed');
      expect(screen.getByText('first-action')).toBeTruthy();
      expect(screen.getByText('second-action')).toBeTruthy();
      fireEvent.click(clearButton());
      expect(screen.queryByRole('alert')).toBeNull();
      page.tails[1]!.resolve({ entries: [], cursor: 2, live: null });
      await settle();
      expect(screen.queryByText('first-action')).toBeNull();
    });

    it.each(['rejects', 'answers'] as const)('leaves the next root alone when the last one %s late', async (how) => {
      const [old, next] = [heldTail('old-action'), heldTail('next-action')];
      const view = renderWithIcons(<DispatchView client={old.client} rootId="r" />);
      await screen.findByText('old-action');
      fireEvent.click(clearButton());
      view.rerender(<DispatchView client={next.client} rootId="r" />);
      await screen.findByText('next-action');
      if (how === 'rejects') old.tails[0]!.reject(new Error('the root r is gone'));
      else old.tails[0]!.resolve({ entries: [], cursor: 9, live: null });
      await settle();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.getByText('next-action')).toBeTruthy();
    });

    it('shows each conversion once when coords go off and on meanwhile', async () => {
      const page = heldTail('first-action');
      page.convert(1);
      renderWithIcons(<DispatchView client={page.client} rootId="r" />);
      await screen.findByText('first-action');
      const coords = screen.getByRole('switch', { name: 'coords' });
      fireEvent.click(coords);
      expect(await screen.findAllByText('fallback')).toHaveLength(1);
      fireEvent.click(clearButton());
      page.convert(2);
      const release = page.hold();
      await page.announce();
      release();
      await settle();
      expect(screen.getAllByText('fallback')).toHaveLength(2);
      fireEvent.click(coords);
      fireEvent.click(coords);
      page.tails[0]!.resolve({ entries: [], cursor: 1, live: null, coords: { entries: [], cursor: 1 } });
      await settle();
      await page.announce();
      expect(screen.getAllByText('fallback')).toHaveLength(1);
    });
  });

  it('keeps a handled record that more hidden unhandled ones arrive after than the panel keeps', async () => {
    const ring: unknown[] = [{ ...bareDragSelect, fired: 'kept-action' }];
    for (let i = 0; i < 250; i++) ring.push(nothingMatched);
    const page = fakePage((async (_root: string, m: { cursor: number }) => ({
      entries: ring.slice(m.cursor, m.cursor + 50), cursor: Math.min(ring.length, m.cursor + 50), live: null,
    })) as () => Promise<unknown>);
    renderWithIcons(<DispatchView client={page.client} rootId="r" />);
    for (let i = 0; i < 6; i++) await act(async () => { for (const l of page.listeners) l('r', ['trace']); await new Promise((r) => setTimeout(r, 0)); });
    expect(await screen.findByText('kept-action')).toBeTruthy();
  });
  it('starts over, coords switched off, when its client changes', async () => {
    const ring: unknown[] = [{ ...bareDragSelect, fired: 'once-action' }];
    const serve = () => fakePage((async (_root: string, m: { cursor: number }) => ({
      entries: ring.slice(m.cursor), cursor: ring.length, live: null,
    })) as () => Promise<unknown>);
    const first = serve();
    const view = renderWithIcons(<DispatchView client={first.client} rootId="r" />);
    await act(async () => { for (const l of first.listeners) l('r', ['trace']); });
    expect(await screen.findByText('once-action')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'coords' }));
    const second = serve();
    view.rerender(<DispatchView client={second.client} rootId="r" />);
    await act(async () => { for (const l of second.listeners) l('r', ['trace']); await new Promise((r) => setTimeout(r, 0)); });
    expect(screen.getAllByText('once-action')).toHaveLength(1);
    expect((screen.getByRole('switch', { name: 'coords' }) as HTMLInputElement).checked).toBe(false);
  });

  it('opens no record of a new client because a record of the old one with its seq was open', async () => {
    const serve = (fired: string) => {
      const ring: unknown[] = [{ ...bareDragSelect, fired }];
      return fakePage((async (_root: string, m: { cursor: number }) => ({
        entries: ring.slice(m.cursor), cursor: ring.length, live: null,
      })) as () => Promise<unknown>);
    };
    const first = serve('first-action');
    const view = renderWithIcons(<DispatchView client={first.client} rootId="r" />);
    await act(async () => { for (const l of first.listeners) l('r', ['trace']); });
    expect(await screen.findByText('first-action')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /details/ }));
    expect(screen.getByRole('button', { name: /details/ })).toHaveAttribute('aria-expanded', 'true');
    const second = serve('second-action');
    view.rerender(<DispatchView client={second.client} rootId="r" />);
    await act(async () => { for (const l of second.listeners) l('r', ['trace']); await new Promise((r) => setTimeout(r, 0)); });
    expect(await screen.findByText('second-action')).toBeTruthy();
    expect(screen.getByRole('button', { name: /details/ })).toHaveAttribute('aria-expanded', 'false');
  });
});
