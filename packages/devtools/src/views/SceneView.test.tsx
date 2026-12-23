/** The Scene tab against a page the test plays, whose tree the test rearranges between reads. */
import { afterEach, expect, it } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { DevtoolsArea, DevtoolsNodeSummary } from '../protocol';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import type { DevtoolsClient } from '../client';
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
    if (!rows) throw new Error(`no node ${m.nodeId}`);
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
