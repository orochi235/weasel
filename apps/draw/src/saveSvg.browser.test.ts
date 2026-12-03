/**
 * Save SVG waits for what the document needs to load before it writes, so the download runs after the
 * click has returned: past Chromium's roughly five-second transient user activation, if a paint kind is
 * slow to load. The download must still go through.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { asPaint, registerPaintKindLoader } from '@weasel-js/paint-kinds';
import { asNodeId } from '@weasel-js/core';
import { downloadBlob } from '@weasel-js/editor';
import { documentSvgOf } from './saveSvg';
import { drawScene } from './testScenes';

const DOC = { filename: 'page', backgroundColor: '#ffffff' } as const;

/** A one-page scene with one rect filled by paint kind `id`, whose loader takes `ms`. */
function slowPaintScene(id: string, ms: number) {
  disposers.push(registerPaintKindLoader(id, async () => {
    await new Promise((r) => setTimeout(r, ms));
    return {
      id, label: id, seed: () => asPaint({ kind: id }), colorOf: () => '#123456',
      toSvg: (defId: string) => `<linearGradient id="${defId}" data-kind="${id}"/>`,
    };
  }));
  const scene = drawScene([{ id: 'page-1', width: 100, height: 100 }]);
  scene.add({
    kind: 'mark', layer: 'default', parent: asNodeId('page-1'),
    pose: { x: 0, y: 0, width: 10, height: 10 },
    data: { path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: asPaint({ kind: id }) } },
  });
  return scene;
}

/** How long past the load a download may take to arrive. */
const SLACK_MS = 30_000;

const disposers: (() => void)[] = [];
let button: HTMLButtonElement | null = null;
afterEach(() => {
  for (const d of disposers.splice(0)) d();
  button?.remove();
  button = null;
});

function saveButton(onClick: () => void) {
  button = document.createElement('button');
  button.textContent = 'save';
  button.addEventListener('click', onClick);
  document.body.appendChild(button);
  return page.getByRole('button', { name: 'save' });
}

describe('Save SVG after a paint kind loads', () => {
  it.each([0, 6500])('downloads when the load takes %dms', async (ms) => {
    const kind = `test-slow-${ms}`;
    const scene = slowPaintScene(kind, ms);
    let activeAtDownload: boolean | null = null;
    // What `saveSvgFile` does, with the activation read at the moment it downloads.
    const save = saveButton(() => {
      void documentSvgOf(scene, DOC).then((svg) => {
        activeAtDownload = navigator.userActivation.isActive;
        downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), 'page.svg');
      });
    });
    // Far longer than the load: a download that lands late in a busy run is still this test's, not the next one's.
    await commands.armDownload(ms + SLACK_MS);
    await userEvent.click(save);
    const download = await commands.takeDownload();
    expect(download?.filename).toBe('page.svg');
    expect(download?.text).toContain(`data-kind="${kind}"`);
    // The longest wait outlives the click's activation, so it is what proves the point.
    expect(activeAtDownload).toBe(ms < 5000);
  }, 6500 + SLACK_MS + 5000);

  it('reports no download for a click that starts none', async () => {
    const save = saveButton(() => {});
    await commands.armDownload(1000);
    await userEvent.click(save);
    expect(await commands.takeDownload()).toBeNull();
  });
});
