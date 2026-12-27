/** The Frame tab against a page the test plays, whose fps overlay the test turns on behind the tab's back. */
import { afterEach, expect, it } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import type { DevtoolsClient } from '../client';
import { FrameView } from './FrameView';

afterEach(cleanup);

it('follows the fps overlay when the page turns it on by other means, without a notice', async () => {
  const overlays: Record<string, boolean> = { fps: false };
  const client = {
    onChanged: () => () => {},
    request: async (_root: string, m: { type: string }) => (m.type === 'get-frame'
      ? { paintMs: 1, drawCalls: 2, layers: [] }
      : { selection: [], view: {}, activeTool: null, tools: [], overlays: { ...overlays }, probes: {} }),
  } as unknown as DevtoolsClient;
  renderWithIcons(<FrameView client={client} rootId="r" />);
  expect(await screen.findByText(/measures its paints only while/)).toBeTruthy();
  overlays.fps = true;
  await waitFor(() => expect(screen.queryByText(/measures its paints only while/)).toBeNull(), { timeout: 2000 });
});

it('drops the last frame when the fps overlay turns off, rather than showing it as current when it turns on', async () => {
  const overlays: Record<string, boolean> = { fps: true };
  let frames: 'answer' | 'hold' = 'answer';
  const client = {
    onChanged: () => () => {},
    request: async (_root: string, m: { type: string; overlays?: { fps: boolean } }) => {
      if (m.type === 'set-overlays') { overlays.fps = m.overlays!.fps; return null; }
      if (m.type === 'get-frame') return frames === 'answer' ? { paintMs: 9.5, drawCalls: 2, layers: [] } : new Promise(() => {});
      return { selection: [], view: {}, activeTool: null, tools: [], overlays: { ...overlays }, probes: {} };
    },
  } as unknown as DevtoolsClient;
  renderWithIcons(<FrameView client={client} rootId="r" />);
  expect(await screen.findByText(/9\.50/)).toBeTruthy();
  frames = 'hold';
  fireEvent.click(screen.getByRole('switch', { name: 'fps overlay' }));
  await screen.findByText(/measures its paints only while/);
  fireEvent.click(screen.getByRole('switch', { name: 'fps overlay' }));
  expect(await screen.findByText('No paint measured yet.')).toBeTruthy();
  expect(screen.queryByText(/9\.50/)).toBeNull();
});

it("shows why the root's state could not be read, not the overlay note", async () => {
  const client = {
    onChanged: () => () => {},
    request: async () => { throw new Error('no canvas r'); },
  } as unknown as DevtoolsClient;
  renderWithIcons(<FrameView client={client} rootId="r" />);
  expect(await screen.findByText('no canvas r')).toBeTruthy();
  expect(screen.queryByText(/measures its paints only while/)).toBeNull();
});

it('keeps one frame read out at a time, so a slow answer never replaces a newer one', async () => {
  let calls = 0;
  let pending = 0;
  let most = 0;
  const client = {
    onChanged: () => () => {},
    request: (_root: string, m: { type: string }) => {
      if (m.type !== 'get-frame') {
        return Promise.resolve({ selection: [], view: {}, activeTool: null, tools: [], overlays: { fps: true }, probes: {} });
      }
      const paintMs = ++calls === 1 ? 1.11 : 2.22;
      most = Math.max(most, ++pending);
      return new Promise((resolve) => setTimeout(() => {
        pending--;
        resolve({ paintMs, drawCalls: 2, layers: [] });
      }, paintMs === 1.11 ? 1200 : 0));
    },
  } as unknown as DevtoolsClient;
  renderWithIcons(<FrameView client={client} rootId="r" />);
  expect(await screen.findByText(/2\.22/, {}, { timeout: 3000 })).toBeTruthy();
  await new Promise((r) => setTimeout(r, 700));
  expect(screen.queryByText(/1\.11/)).toBeNull();
  expect(most).toBe(1);
});

it('turns the fps overlay back off on a second press made before the page answers the first', async () => {
  const sent: unknown[] = [];
  let reads = 0;
  const client = {
    onChanged: () => () => {},
    request: async (_root: string, m: { type: string; overlays?: unknown }) => {
      if (m.type === 'set-overlays') { sent.push(m.overlays); return null; }
      if (reads++ > 0) return new Promise(() => {});
      return { selection: [], view: {}, activeTool: null, tools: [], overlays: { fps: false }, probes: {} };
    },
  } as unknown as DevtoolsClient;
  renderWithIcons(<FrameView client={client} rootId="r" />);
  const fps = await screen.findByRole('switch', { name: 'fps overlay' });
  await waitFor(() => expect(fps).not.toBeDisabled());
  fireEvent.click(fps);
  fireEvent.click(fps);
  expect(sent).toEqual([{ fps: true }, { fps: false }]);
});

/** A page whose fps overlay stays on whatever the panel sends, and whose frame reads the test settles by hand. */
function heldFrames() {
  const pending: ((v: unknown) => void)[] = [];
  let frameReads = 0;
  const client = {
    onChanged: () => () => {},
    request: (_root: string, m: { type: string }) => {
      if (m.type === 'set-overlays') return Promise.resolve(null);
      if (m.type === 'get-frame') {
        frameReads++;
        return new Promise((resolve) => { pending.push(resolve); });
      }
      return Promise.resolve({ selection: [], view: {}, activeTool: null, tools: [], overlays: { fps: true }, probes: {} });
    },
  } as unknown as DevtoolsClient;
  const answer = (paintMs: number) => act(async () => { pending.shift()!({ paintMs, drawCalls: 2, layers: [] }); });
  return { client, answer, frameReads: () => frameReads, waiting: () => pending.length };
}

const afterPolls = (n: number) => act(() => new Promise((r) => setTimeout(r, n * 500 + 100)));

it('starts no queued frame read once the tab is gone', async () => {
  const page = heldFrames();
  const view = renderWithIcons(<FrameView client={page.client} rootId="r" />);
  await waitFor(() => expect(page.waiting()).toBe(1));
  await afterPolls(1);
  view.unmount();
  await page.answer(1);
  await afterPolls(1);
  expect(page.frameReads()).toBe(1);
});

it('keeps a late answer from a replaced connection out of the current frame', async () => {
  const old = heldFrames();
  const view = renderWithIcons(<FrameView client={old.client} rootId="r" />);
  await waitFor(() => expect(old.waiting()).toBe(1));
  const next = heldFrames();
  view.rerender(<FrameView client={next.client} rootId="r" />);
  await waitFor(() => expect(next.waiting()).toBe(1));
  await next.answer(2.22);
  expect(await screen.findByText(/2\.22/)).toBeTruthy();
  await old.answer(1.11);
  expect(screen.queryByText(/1\.11/)).toBeNull();
  expect(screen.getByText(/2\.22/)).toBeTruthy();
});

it('drops the shown frame when the fps switch goes off and on between two of the page’s snapshots', async () => {
  const page = heldFrames();
  renderWithIcons(<FrameView client={page.client} rootId="r" />);
  await waitFor(() => expect(page.waiting()).toBe(1));
  await page.answer(9.5);
  expect(await screen.findByText(/9\.50/)).toBeTruthy();
  const fps = screen.getByRole('switch', { name: 'fps overlay' });
  fireEvent.click(fps);
  fireEvent.click(fps);
  expect(screen.queryByText(/9\.50/)).toBeNull();
});

it('reads and shows no frame while its switch is off, though the page still reports the overlay on', async () => {
  const page = heldFrames();
  renderWithIcons(<FrameView client={page.client} rootId="r" />);
  await waitFor(() => expect(page.waiting()).toBe(1));
  const held = page.client.request.bind(page.client);
  // The page takes the write without answering, so its snapshots go on saying `fps: true`.
  page.client.request = ((root: string, m: { type: string }) =>
    (m.type === 'set-overlays' ? new Promise(() => {}) : held(root, m as never))) as typeof page.client.request;
  fireEvent.click(screen.getByRole('switch', { name: 'fps overlay' }));
  expect(screen.getByText(/measures its paints only while/)).toBeTruthy();
  await page.answer(9.5);
  await afterPolls(2);
  expect(page.frameReads()).toBe(1);
  expect(screen.queryByText(/9\.50/)).toBeNull();
});
