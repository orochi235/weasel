/** A label typed while recording in the whole editor, saved to a file and played back from it. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { createRoot, type Root } from 'react-dom/client';
import { ActionsProvider, DepRegistryProvider, SelectionContextProvider } from '@weasel-js/routing/react';
import '@weasel-js/theme/tokens.css';
import { App } from '../App';
import { drawPrefs } from '../prefs';
import { LS_KEY } from '../sceneLoading';
import { withIcons as WithIcons } from '../testIcons';

const saved = vi.hoisted(() => [] as Blob[]);
vi.mock('@weasel-js/editor', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/editor')>()),
  downloadBlob: (blob: Blob) => { saved.push(blob); },
  pickFile: async () => saved.at(-1) ?? null,
}));

let root: Root | null = null;
let mountPoint: HTMLDivElement | null = null;

beforeEach(async () => {
  await page.viewport(1280, 800);
  localStorage.clear();
  saved.length = 0;
  localStorage.setItem(LS_KEY, JSON.stringify({
    version: 2,
    nodes: [{
      id: 'label', kind: 'mark', layer: 'default', parent: null,
      pose: { x: 80, y: 80, width: 400, height: 100 }, data: { text: 'Hello', style: { fontSize: 48 } },
    }],
  }));
  drawPrefs().set('recording.afterPlay', 'keep');
});

afterEach(() => {
  root?.unmount();
  mountPoint?.remove();
  drawPrefs().reset();
  localStorage.clear();
});

async function mountApp(): Promise<{ host: HTMLElement; canvas: HTMLCanvasElement }> {
  mountPoint = document.body.appendChild(document.createElement('div'));
  document.body.style.margin = '0';
  root = createRoot(mountPoint);
  root.render(
    <WithIcons>
      <DepRegistryProvider>
        <ActionsProvider>
          <SelectionContextProvider>
            <App />
          </SelectionContextProvider>
        </ActionsProvider>
      </DepRegistryProvider>
    </WithIcons>,
  );
  await expect.poll(() => document.querySelector('.wd-canvas-host canvas')).not.toBeNull();
  const host = document.querySelector<HTMLElement>('.wd-canvas-host')!;
  return { host, canvas: host.querySelector('canvas')! };
}

/** The label's text as the document last saved it. */
const text = (): string | undefined => {
  const { nodes } = JSON.parse(localStorage.getItem(LS_KEY) ?? '{"nodes":[]}') as { nodes: { id: string; data: { text?: string } }[] };
  return nodes.find((n) => n.id === 'label')?.data.text;
};
const editor = (): Element | null => document.querySelector('.wd-canvas-host [contenteditable="true"]');
const button = (name: RegExp) => page.getByRole('button', { name });

it('plays a typed label back to the same text from the file it was saved as', async () => {
  const { host, canvas } = await mountApp();
  // The page is a letter sheet fitted to the workspace with 24px of padding; this is a point on the label's text.
  const box = host.getBoundingClientRect();
  const scale = Math.min((box.width - 48) / 816, (box.height - 48) / 1056);
  const at = { clientX: box.left + box.width / 2 + (120 - 408) * scale, clientY: box.top + box.height / 2 + (110 - 528) * scale };

  await userEvent.click(button(/^Record input/));
  for (const type of ['pointerdown', 'pointerup', 'pointerdown', 'pointerup']) {
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, ...at,
    }));
  }
  await expect.poll(editor).not.toBeNull();
  await userEvent.keyboard('{End}, world{Escape}');
  await expect.poll(editor).toBeNull();
  await expect.poll(text).toBe('Hello, world');
  await userEvent.click(button(/^Record input/));
  await expect.poll(() => saved.length).toBe(1);

  await userEvent.click(button(/^Undo/));
  await expect.poll(text).toBe('Hello');
  await userEvent.click(button(/^Play recording/));
  await expect.poll(text, { timeout: 15_000 }).toBe('Hello, world');
  expect(editor()).toBeNull();
});
