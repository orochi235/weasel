import { expect, it, vi } from 'vitest';

const reloadOnStaleChunks = vi.hoisted(() => vi.fn());

vi.mock('@shared/chunkReload', () => ({ reloadOnStaleChunks }));
vi.mock('@shared/defaultFont', () => ({ registerDefaultFont: () => {} }));
vi.mock('./steps', () => ({
  STEPS: [{ chapter: 1, title: 'A step', load: () => new Promise(() => {}) }],
}));

it('arms the one-shot stale-chunk reload before the chapter loads', async () => {
  history.replaceState(null, '', '/?embed&chapter=1');
  const root = document.createElement('div');
  root.id = 'root';
  document.body.append(root);
  await import('./main');
  expect(reloadOnStaleChunks).toHaveBeenCalledOnce();
});
