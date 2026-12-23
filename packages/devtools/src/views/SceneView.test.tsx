/** The Scene tab against a page the test plays, whose tree the test rearranges between reads. */
import { afterEach, expect, it } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { NO_NODE, type DevtoolsArea, type DevtoolsNodeSummary } from '../protocol';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { DevtoolsRequestError, type DevtoolsClient } from '../client';
import { SceneView } from './SceneView';

afterEach(cleanup);

const group = (id: string, childCount = 1): DevtoolsNodeSummary =>
  ({ id, kind: 'group', layer: 'main', childCount, hidden: false, locked: false, pickable: true });
const row = (name: string) => screen.getByRole('treeitem', { name: new RegExp(`^${name}\\b`) });

function fakePage(tree: Record<string, DevtoolsNodeSummary[]>) {
  const listeners = new Set<(rootId: string, areas: DevtoolsArea[]) => void>();
  const client = {
    onChanged: (l: (rootId: string, areas: DevtoolsArea[]) => void) => { listeners.add(l); return () => listeners.delete(l); },
    request: async (_root: string, m: { type: string; nodeId?: string }) =>
      (m.type === 'get-children' ? tree[m.nodeId ?? ''] ?? [] : null),
  } as unknown as DevtoolsClient;
  const changed = () => { for (const l of listeners) l('r', ['scene']); };
  return { client, changed };
}

it('draws each node once when a level it left behind still lists an ancestor', async () => {
  const tree: Record<string, DevtoolsNodeSummary[]> = { '': [group('B')], B: [group('A')], A: [group('X', 0)] };
  const page = fakePage(tree);
  renderWithIcons(<SceneView client={page.client} rootId="r" />);
  fireEvent.keyDown(await waitFor(() => row('B')), { key: 'ArrowRight' });
  fireEvent.keyDown(await waitFor(() => row('A')), { key: 'ArrowRight' });
  await waitFor(() => row('X'));
  fireEvent.keyDown(row('B'), { key: 'ArrowLeft' });
  tree[''] = [group('A')];
  tree.A = [group('B')];
  tree.B = [group('X', 0)];
  await act(async () => { page.changed(); await new Promise((r) => setTimeout(r, 0)); });
  fireEvent.keyDown(row('B'), { key: 'ArrowRight' });
  await waitFor(() => expect(row('X')).toBeTruthy());
  for (const id of ['A', 'B', 'X']) expect(screen.getAllByRole('treeitem', { name: new RegExp(`^${id}\\b`) })).toHaveLength(1);
});

it('draws a branch whose levels name each other in a loop without recursing forever', async () => {
  const tree: Record<string, DevtoolsNodeSummary[]> = { '': [group('B')], B: [group('A')], A: [group('B')] };
  const page = fakePage(tree);
  renderWithIcons(<SceneView client={page.client} rootId="r" />);
  fireEvent.keyDown(await waitFor(() => row('B')), { key: 'ArrowRight' });
  fireEvent.keyDown(await waitFor(() => row('A')), { key: 'ArrowRight' });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  expect(screen.getAllByRole('treeitem', { name: /^B\b/ })).toHaveLength(1);
});

it('stops reloading a branch once its node is gone, and shows a node reusing its id closed', async () => {
  const tree: Record<string, DevtoolsNodeSummary[]> = { '': [group('G')], G: [group('X', 0)] };
  const page = fakePage(tree);
  const asked: string[] = [];
  page.client.request = (async (_root: string, m: { type: string; nodeId?: string }) => {
    if (m.nodeId) asked.push(m.nodeId);
    const rows = tree[m.nodeId ?? ''];
    if (!rows) throw new DevtoolsRequestError(`no node ${m.nodeId}`, NO_NODE);
    return rows;
  }) as typeof page.client.request;
  renderWithIcons(<SceneView client={page.client} rootId="r" />);
  fireEvent.keyDown(await waitFor(() => row('G')), { key: 'ArrowRight' });
  await waitFor(() => row('X'));
  tree[''] = [];
  delete tree.G;
  await act(async () => { page.changed(); await new Promise((r) => setTimeout(r, 0)); });
  asked.length = 0;
  await act(async () => { page.changed(); await new Promise((r) => setTimeout(r, 0)); });
  expect(asked).toEqual([]);
  tree[''] = [group('G')];
  tree.G = [group('X', 0)];
  await act(async () => { page.changed(); await new Promise((r) => setTimeout(r, 0)); });
  expect(row('G')).toHaveAttribute('aria-expanded', 'false');
});

it('shows completed reads while folding repeated scene notices into one follow-up', async () => {
  const page = fakePage({});
  const replies: ((rows: DevtoolsNodeSummary[]) => void)[] = [];
  page.client.request = (() => new Promise<DevtoolsNodeSummary[]>((resolve) => { replies.push(resolve); })) as typeof page.client.request;
  renderWithIcons(<SceneView client={page.client} rootId="r" />);
  act(() => { page.changed(); page.changed(); });
  expect(replies).toHaveLength(1);
  await act(async () => { replies[0]!([group('Old', 0)]); });
  expect(row('Old')).toBeTruthy();
  expect(replies).toHaveLength(2);
  await act(async () => { replies[1]!([group('New', 0)]); });
  expect(replies).toHaveLength(2);
  expect(row('New')).toBeTruthy();
  expect(screen.queryByRole('treeitem', { name: /^Old\b/ })).toBeNull();
});

it("highlights a node from anywhere in its own row, and nothing from the space beside its open branch's rows", async () => {
  const page = fakePage({ '': [group('G')], G: [group('X', 0)] });
  const lit: string[][] = [];
  const request = page.client.request.bind(page.client);
  page.client.request = ((root: string, m: { type: string; ids?: string[] }) => {
    if (m.type === 'highlight') lit.push(m.ids!);
    return request(root, m as never);
  }) as typeof page.client.request;
  renderWithIcons(<SceneView client={page.client} rootId="r" />);
  fireEvent.keyDown(await waitFor(() => row('G')), { key: 'ArrowRight' });
  await waitFor(() => row('X'));
  fireEvent.pointerOver(row('X').querySelector('[data-node-id]')!);
  fireEvent.pointerOver(row('G').querySelector('[role="group"]')!);
  fireEvent.pointerOver(within(row('G').firstElementChild as HTMLElement).getByText('main'));
  expect(lit).toEqual([['X'], [], ['G']]);
});

/** `page`, with each `get-children` it is asked listed by parent, answered by `answer` where that gives a promise. */
function watched(tree: Record<string, DevtoolsNodeSummary[]>, answer: (parent: string) => Promise<DevtoolsNodeSummary[]> | undefined = () => undefined) {
  const page = fakePage(tree);
  const asked: string[] = [];
  const request = page.client.request.bind(page.client);
  page.client.request = ((root: string, m: { type: string; nodeId?: string }) => {
    if (m.type !== 'get-children') return request(root, m as never);
    asked.push(m.nodeId ?? '');
    return answer(m.nodeId ?? '') ?? request(root, m as never);
  }) as typeof page.client.request;
  return { ...page, asked };
}

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

it("reads nothing under a folded ancestor, and shows its branches open again, read afresh, when it reopens", async () => {
  const tree = { '': [group('A')], A: [group('B')], B: [group('X', 0)] };
  const page = watched(tree);
  renderWithIcons(<SceneView client={page.client} rootId="r" />);
  fireEvent.keyDown(await waitFor(() => row('A')), { key: 'ArrowRight' });
  fireEvent.keyDown(await waitFor(() => row('B')), { key: 'ArrowRight' });
  await waitFor(() => row('X'));
  fireEvent.keyDown(row('A'), { key: 'ArrowLeft' });
  page.asked.length = 0;
  act(() => page.changed());
  await settle();
  expect(page.asked).toEqual(['']);
  tree.B = [group('Y', 0)];
  fireEvent.keyDown(row('A'), { key: 'ArrowRight' });
  await waitFor(() => row('Y'));
  expect(row('B')).toHaveAttribute('aria-expanded', 'true');
  expect(page.asked).toEqual(['', 'A', 'B']);
});

it.each(['branch', 'top level'])('keeps a branch open when its node is deleted and restored while the first read is out, the %s answering first', async (first) => {
  const held: { parent: string; settle(): void }[] = [];
  let gone = false;
  let hold = false;
  const page = watched({ '': [group('G')], G: [group('X', 0)] }, (parent) => {
    if (!hold) return undefined;
    const wasGone = gone;
    return new Promise((resolve, reject) => {
      held.push({
        parent,
        settle: () => {
          if (!wasGone) resolve(parent === '' ? [group('G')] : [group('X', 0)]);
          else if (parent === '') resolve([]);
          else reject(new DevtoolsRequestError('no node "G"', NO_NODE));
        },
      });
    });
  });
  renderWithIcons(<SceneView client={page.client} rootId="r" />);
  fireEvent.keyDown(await waitFor(() => row('G')), { key: 'ArrowRight' });
  await waitFor(() => row('X'));
  hold = true;
  gone = true;
  act(() => page.changed());
  gone = false;
  act(() => page.changed());
  expect(held).toHaveLength(2);
  held.sort((a) => ((a.parent === '') === (first === 'top level') ? -1 : 1));
  while (held.length > 0) await act(async () => { held.shift()!.settle(); });
  expect(row('G')).toHaveAttribute('aria-expanded', 'true');
  expect(row('X')).toBeTruthy();
});

it('keeps a branch and its rows through a read that fails, saying why, and recovers with no notice', async () => {
  let failing = false;
  const page = watched({ '': [group('G')], G: [group('X', 0)] }, (parent) =>
    (failing && parent === 'G' ? Promise.reject(new Error('port gone')) : undefined));
  renderWithIcons(<SceneView client={page.client} rootId="r" />);
  fireEvent.keyDown(await waitFor(() => row('G')), { key: 'ArrowRight' });
  await waitFor(() => row('X'));
  failing = true;
  act(() => page.changed());
  expect((await screen.findByRole('alert')).textContent).toBe('port gone');
  expect(row('G')).toHaveAttribute('aria-expanded', 'true');
  expect(row('X')).toBeTruthy();
  failing = false;
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull(), { timeout: 2000 });
  expect(row('X')).toBeTruthy();
});

it('keeps the open branches through a failed read of the top level, and recovers with no notice', async () => {
  let failing = false;
  const page = watched({ '': [group('G')], G: [group('X', 0)] }, () => (failing ? Promise.reject(new Error('port gone')) : undefined));
  renderWithIcons(<SceneView client={page.client} rootId="r" />);
  fireEvent.keyDown(await waitFor(() => row('G')), { key: 'ArrowRight' });
  await waitFor(() => row('X'));
  failing = true;
  act(() => page.changed());
  expect(await screen.findByText('port gone')).toBeTruthy();
  failing = false;
  await waitFor(() => row('X'), { timeout: 2000 });
});
