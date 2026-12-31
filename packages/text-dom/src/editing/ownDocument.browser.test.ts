/** An editor in a same-origin iframe draws in the canvas's face, which the iframe's document has to hold itself. */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { loadFontOutlines, registerFontOutlines } from '@weasel-js/font';
import { resolveTextStyle, type StyledRun } from '@weasel-js/text';
import { openEditOverlay, type EditOverlay } from './editOverlay';
import ttfUrl from '../../../../assets/fonts/inter/inter.ttf?url';

const TEXT = 'Wide illusory millimetres';
const FAMILY = 'Frame Outline';
const RUN_FAMILY = 'Frame Outline Run';

const open: EditOverlay[] = [];

beforeAll(async () => {
  registerFontOutlines(FAMILY, {}, ttfUrl);
  registerFontOutlines(RUN_FAMILY, {}, ttfUrl);
  expect(await loadFontOutlines(FAMILY)).toBe('ready');
  expect(await loadFontOutlines(RUN_FAMILY)).toBe('ready');
});

afterEach(() => {
  for (const edit of open.splice(0)) edit.remove();
  document.body.replaceChildren();
});

function containerIn(doc: Document): HTMLElement {
  const container = doc.createElement('div');
  Object.assign(container.style, { position: 'relative', width: '600px', height: '100px' });
  doc.body.appendChild(container);
  return container;
}

function frameDocument(): Document {
  const frame = document.createElement('iframe');
  Object.assign(frame.style, { width: '700px', height: '200px' });
  document.body.appendChild(frame);
  return frame.contentDocument!;
}

function edit(
  container: HTMLElement, { family = FAMILY, runs, hold = 5000, from }: {
    family?: string; runs?: StyledRun[]; hold?: number; from?: EditOverlay;
  } = {},
): EditOverlay {
  const style = resolveTextStyle({ fontFamily: family, fontSize: 24 });
  const frame = { pose: () => ({ x: 0, y: 0, width: 600, height: 40, fontSize: 24 }), clip: () => null, style: () => style };
  let carried;
  if (from) {
    const content = from.overlay.ownerDocument.createDocumentFragment();
    content.append(...from.overlay.childNodes);
    carried = { content, draft: from.draft, hadFocus: false };
  }
  const opened = openEditOverlay(container, { text: TEXT, runs, style, carried }, frame, hold, 'end');
  open.push(opened);
  return opened;
}

async function textWidth({ overlay }: EditOverlay): Promise<number> {
  await expect.poll(() => overlay.style.opacity).toBe('');
  await overlay.ownerDocument.fonts.ready;
  const range = overlay.ownerDocument.createRange();
  range.selectNodeContents(overlay);
  return range.getBoundingClientRect().width;
}

const loadedIn = (doc: Document) => [...doc.fonts].filter((f) => f.status === 'loaded');

describe('an edit overlay in an iframe', () => {
  it('draws a registered outline face as the script\'s own document does', async () => {
    const here = await textWidth(edit(containerIn(document)));
    const doc = frameDocument();
    const framed = edit(containerIn(doc));
    expect(await textWidth(framed)).toBeCloseTo(here, 1);
    expect(loadedIn(doc)).toHaveLength(1);
    // A family with no file draws in the fallback, whose width the check above has to tell apart.
    expect(Math.abs(await textWidth(edit(containerIn(doc), { family: 'No Such Family' })) - here)).toBeGreaterThan(5);
  });

  it('loads the faces of an edit carried in from another document, with no hold', async () => {
    const runs = [{ text: TEXT, fontFamily: RUN_FAMILY }];
    const here = edit(containerIn(document), { runs });
    const width = await textWidth(here);
    const doc = frameDocument();
    const carried = edit(containerIn(doc), { runs, hold: 0, from: here });
    await expect.poll(() => loadedIn(doc).length).toBe(2);
    expect(await textWidth(carried)).toBeCloseTo(width, 1);
  });
});
