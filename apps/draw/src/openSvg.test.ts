import { afterEach, describe, expect, it, vi } from 'vitest';
import { solid } from '@weasel-js/paint';
import { asNodeId, createScene, pagesOf } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { WeaselDrawData, WeaselDrawLayer, WeaselDrawPose } from './drawDocument';
import { importSvgFile, importSvgText, openSvgFile, openSvgText, UnreadableSvgError } from './openSvg';
import { toast } from '@weasel-js/ui/components/Toast';
import { contentRoots } from '@weasel-js/core';
import { backgroundOf, setBackground } from './docBackground';
import { drawScene } from './testScenes';
import { LEGACY_DRAW_NAMESPACES } from './svgLegacy';
import { documentSvgOf } from './saveSvg';
import { documentReplacements, svgOpenOrder } from './svgOpenOrder';

function sceneWithOneShape() {
  const legal = { width: 816, height: 1344 };
  const scene = drawScene([{ id: 'page-1', ...legal }, { id: 'page-2', ...legal }]);
  scene.add({
    kind: 'mark', layer: 'default', id: asNodeId('old'), parent: asNodeId('page-1'),
    pose: { x: 0, y: 0, width: 10, height: 10 },
    data: { path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } },
  });
  return scene;
}

const svg = (body: string, attrs = ''): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wd="${LEGACY_DRAW_NAMESPACES.wd}" viewBox="0 0 100 100" ${attrs}>${body}</svg>`;
const TWO = '<g><rect x="1" y="1" width="5" height="5" fill="#ff0000"/></g><circle cx="50" cy="50" r="4" fill="#00ff00"/>';

describe('openSvgText', () => {
  it('replaces the document with the file, as one undo entry labeled Open', () => {
    const scene = sceneWithOneShape();
    openSvgText(scene, svg(TWO), 'art.svg');
    expect(scene.get(asNodeId('old'))).toBeUndefined();
    expect(contentRoots(scene)).toHaveLength(2);
    expect(scene.get(contentRoots(scene)[0])!.kind).toBe('group');
    expect(scene.childrenOf(contentRoots(scene)[0])).toHaveLength(1);
    expect(scene.historyEntries().at(-1)!.label).toBe('Open');

    scene.undo();
    expect(contentRoots(scene)).toEqual([asNodeId('old')]);
  });

  it('replaces locked content and a locked page', () => {
    const scene = sceneWithOneShape();
    scene.setLocked(asNodeId('old'), true);
    scene.setLocked(asNodeId('page-2'), true);
    expect(() => openSvgText(scene, svg(TWO), 'art.svg')).not.toThrow();
    expect(scene.get(asNodeId('old'))).toBeUndefined();
    expect(contentRoots(scene)).toHaveLength(2);
  });

  it('keeps hidden content, hidden, so an exported hidden node opens as it was', () => {
    const scene = sceneWithOneShape();
    openSvgText(scene, svg('<g display="none"><rect x="1" y="1" width="5" height="5"/></g><rect x="9" y="9" width="5" height="5" display="none"/>'), 'a.svg');
    expect(contentRoots(scene).map((id) => scene.get(id)!.hidden)).toEqual([true, true]);
    expect(scene.isHidden(scene.childrenOf(contentRoots(scene)[0])[0])).toBe(true);
  });

  it('names the document after the picked file', () => {
    expect(openSvgText(sceneWithOneShape(), svg(TWO), 'art.svg').filename).toBe('art.svg');
  });

  it('opens as one page of the paper size the file declares, in the Open entry', () => {
    const scene = sceneWithOneShape();
    openSvgText(scene, svg(TWO, 'wd:paperSize="a4"'), 'a.svg');
    expect(pagesOf(scene)?.pages).toEqual([{ id: 'page-1', width: 794, height: 1123 }]);
    scene.undo();
    expect(pagesOf(scene)?.pages).toHaveLength(2);
  });

  it('opens a file that declares no paper size as one page of the first page\'s size', () => {
    const scene = sceneWithOneShape();
    openSvgText(scene, svg(TWO), 'a.svg');
    expect(pagesOf(scene)?.pages).toEqual([{ id: 'page-1', width: 816, height: 1344 }]);
  });

  it('resets the background to white when the file names none, and undo puts the old one back', () => {
    const scene = sceneWithOneShape();
    setBackground(scene, '#336699');
    openSvgText(scene, svg(TWO), 'a.svg');
    expect(backgroundOf(scene)).toBe('#ffffff');
    scene.undo();
    expect(backgroundOf(scene)).toBe('#336699');
  });

  it("takes the file's background in the same undo entry", () => {
    const scene = sceneWithOneShape();
    const file = svg(`<path wd:role="background" d="M0 0H100V100H0Z" fill="#ffcc00"/>${TWO}`);
    openSvgText(scene, file, 'a.svg');
    expect(backgroundOf(scene)).toBe('#ffcc00');
    scene.undo();
    expect(backgroundOf(scene)).toBe('#ffffff');
  });

  it('passes each import warning to onWarn', () => {
    const warnings: unknown[] = [];
    openSvgText(sceneWithOneShape(), svg('<foreignObject width="5" height="5"/>'), 'a.svg', (w) => warnings.push(w));
    expect(warnings.length).toBeGreaterThan(0);
  });
});

describe('a clipped group', () => {
  const CLIPPED = '<clipPath id="c"><rect x="10" y="10" width="20" height="40"/></clipPath>'
    + '<g clip-path="url(#c)"><rect width="100" height="100" fill="#ff0000"/></g>';
  const clip = { path: { kind: 'rect', x: 10, y: 10, width: 20, height: 40 }, fill: null };

  it('opens as a group declaring and holding its clip', () => {
    const scene = sceneWithOneShape();
    openSvgText(scene, svg(CLIPPED), 'a.svg');
    expect(scene.get(contentRoots(scene)[0])).toMatchObject({ kind: 'group', clip: 'outline', data: clip });
  });

  it('imports as a group declaring and holding its clip', () => {
    const scene = sceneWithOneShape();
    importSvgText(scene, svg(CLIPPED));
    expect(scene.get(contentRoots(scene)[1])).toMatchObject({ kind: 'group', clip: 'outline', data: clip });
  });
});

describe('Save then Open: a mark with children', () => {
  const PAGE = { filename: 'page', backgroundColor: '#ffffff' } as const;
  const rect = (w: number, h: number) => ({ kind: 'rect' as const, x: 0, y: 0, width: w, height: h });

  /** A group holding a red mark that holds two blue ones; `clip` is the red mark's. */
  function drawn(clip?: 'outline') {
    const scene = createScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({ systemLayers: [{ id: 'default' }] });
    const g = scene.add({ kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 40, height: 40 }, data: {} });
    const m = scene.add({
      kind: 'mark', layer: 'default', parent: g, pose: { x: 0, y: 0, width: 40, height: 40 },
      data: { path: rect(40, 40), fill: { paint: solid('#ff0000') } }, ...(clip ? { clip } : {}),
    });
    for (const x of [5, 20]) {
      scene.add({
        kind: 'mark', layer: 'default', parent: m, pose: { x, y: 5, width: 10, height: 10 },
        data: { path: rect(10, 10), fill: { paint: solid('#0000ff') } },
      });
    }
    return scene;
  }
  type Drawn = ReturnType<typeof drawn>;
  /** Each node, depth first, as its kind and the index of its parent in the same list. */
  const shape = (scene: Drawn) => {
    const order: NodeId[] = [];
    const walk = (id: NodeId) => { order.push(id); scene.childrenOf(id).forEach(walk); };
    contentRoots(scene).forEach(walk);
    return order.map((id) => {
      const n = scene.get(id)!;
      return [n.kind, n.parent === null ? -1 : order.indexOf(n.parent)];
    });
  };

  it.each([undefined, 'outline'] as const)('reopens with the same kinds and parents, clip %s', async (clip) => {
    const saved = drawn(clip);
    const reopened = sceneWithOneShape();
    openSvgText(reopened, await documentSvgOf(saved, PAGE), 'page.svg');
    expect(shape(reopened)).toEqual(shape(saved));
    expect(shape(reopened)).toEqual([['group', -1], ['mark', 0], ['mark', 1], ['mark', 1]]);
    const mark = reopened.get(reopened.childrenOf(contentRoots(reopened)[0])[0])!;
    expect(mark.data.fill).toMatchObject({ paint: { color: '#ff0000' } });
    expect(mark.clip).toBe(clip);
    expect(reopened.get(reopened.childrenOf(mark.id)[0])!.data.fill).toMatchObject({ paint: { color: '#0000ff' } });
  });

  it('reopens each node with the name and the lock the Layers panel gave it', async () => {
    const saved = createScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({ systemLayers: [{ id: 'default' }] });
    const g = saved.add({ kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 40, height: 40 }, data: { label: 'Frame' } });
    const m = saved.add({
      kind: 'mark', layer: 'default', parent: g, pose: { x: 0, y: 0, width: 40, height: 40 },
      data: { path: rect(40, 40), fill: { paint: solid('#ff0000') }, label: 'Red & <bold>' },
    });
    for (const [x, label] of [[5, undefined], [20, 'Second']] as const) {
      const leaf = saved.add({
        kind: 'mark', layer: 'default', parent: m, pose: { x, y: 5, width: 10, height: 10 },
        data: { path: rect(10, 10), fill: { paint: solid('#0000ff') }, ...(label ? { label } : {}) },
      });
      if (label) saved.setLocked(leaf, true);
    }
    saved.setLocked(m, true);
    const named = (scene: Drawn) => {
      const order: NodeId[] = [];
      const walk = (id: NodeId) => { order.push(id); scene.childrenOf(id).forEach(walk); };
      contentRoots(scene).forEach(walk);
      return order.map((id) => [scene.get(id)!.data.label, scene.get(id)!.locked === true]);
    };
    const reopened = sceneWithOneShape();
    openSvgText(reopened, await documentSvgOf(saved, PAGE), 'page.svg');
    expect(named(reopened)).toEqual(named(saved));
    expect(named(reopened)).toEqual([['Frame', false], ['Red & <bold>', true], [undefined, false], ['Second', true]]);
  });
});

describe('importSvgText', () => {
  it('keeps what a page of the file cuts off cut, on the document\'s own page', () => {
    const scene = drawScene();
    importSvgText(scene, '<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene"><clipPath id="c"><rect width="50" height="50"/></clipPath>'
      + '<g wzs:role="page" wzs:page-id="other" clip-path="url(#c)"><rect x="40" width="30" height="10"/></g></svg>');
    const [group] = contentRoots(scene).map((id) => scene.get(id)!);
    expect(group).toMatchObject({ kind: 'group', clip: 'outline', pose: { width: 50, height: 50 } });
  });

  it('adds the file to the document, as one undo entry labeled Import SVG', () => {
    const scene = sceneWithOneShape();
    importSvgText(scene, svg(TWO));
    expect(contentRoots(scene)).toHaveLength(3);
    expect(contentRoots(scene)[0]).toBe(asNodeId('old'));
    expect(scene.historyEntries().at(-1)!.label).toBe('Import SVG');

    scene.undo();
    expect(contentRoots(scene)).toEqual([asNodeId('old')]);
  });
});

describe('openSvgFile', () => {
  afterEach(() => vi.restoreAllMocks());

  const pick = (file: File | null): void => {
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
      Object.defineProperty(this, 'files', { value: file ? [file] : [] });
      this.dispatchEvent(new Event(file ? 'change' : 'cancel'));
    });
  };
  const target = (scene = sceneWithOneShape()) => ({
    scene,
    setFilename: vi.fn(),
    showFirstPage: vi.fn(), leaveMode: vi.fn(),
  });

  it('replaces the document with the picked file and names it after the file', async () => {
    pick(new File([svg(TWO, 'wd:paperSize="a4"')], 'art.svg', { type: 'image/svg+xml' }));
    const t = target();
    t.leaveMode.mockImplementation(() => { expect(t.scene.get(asNodeId('old'))).toBeDefined(); });
    await openSvgFile(t);
    expect(t.leaveMode).toHaveBeenCalledOnce();
    expect(t.scene.get(asNodeId('old'))).toBeUndefined();
    expect(contentRoots(t.scene)).toHaveLength(2);
    expect(t.setFilename).toHaveBeenCalledWith('art.svg');
    expect(pagesOf(t.scene)?.pages[0]).toMatchObject({ width: 794, height: 1123 });
    expect(backgroundOf(t.scene)).toBe('#ffffff');
    expect(t.showFirstPage).toHaveBeenCalledOnce();
  });

  it('leaves the document alone when the picker is canceled', async () => {
    pick(null);
    const t = target();
    await openSvgFile(t);
    expect(contentRoots(t.scene)).toEqual([asNodeId('old')]);
    expect(t.setFilename).not.toHaveBeenCalled();
    expect(t.showFirstPage).not.toHaveBeenCalled();
    expect(t.leaveMode).not.toHaveBeenCalled();
  });
});

describe('a file that is not an SVG document', () => {
  afterEach(() => vi.restoreAllMocks());
  const NOT_SVG = '<svg xmlns="http://www.w3.org/2000/svg"><rect';

  it('throws from Open and Import with the document untouched', () => {
    const scene = sceneWithOneShape();
    const entries = scene.historyEntries().length;
    expect(() => openSvgText(scene, NOT_SVG, 'broken.svg')).toThrow(UnreadableSvgError);
    expect(() => importSvgText(scene, '<html/>')).toThrow(UnreadableSvgError);
    expect(contentRoots(scene)).toEqual([asNodeId('old')]);
    expect(pagesOf(scene)?.pages).toHaveLength(2);
    expect(scene.historyEntries()).toHaveLength(entries);
  });

  it('opens as nothing: the document, its name, and the mode stay, and a toast says why', async () => {
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
      Object.defineProperty(this, 'files', { value: [new File([NOT_SVG], 'broken.svg')] });
      this.dispatchEvent(new Event('change'));
    });
    const danger = vi.spyOn(toast, 'danger');
    const t = { scene: sceneWithOneShape(), setFilename: vi.fn(), showFirstPage: vi.fn(), leaveMode: vi.fn() };
    await openSvgFile(t);
    expect(contentRoots(t.scene)).toEqual([asNodeId('old')]);
    expect(t.setFilename).not.toHaveBeenCalled();
    expect(t.leaveMode).not.toHaveBeenCalled();
    expect(t.showFirstPage).not.toHaveBeenCalled();
    expect(danger).toHaveBeenCalledWith('“broken.svg” was not opened', expect.anything());
  });

  it('says so when the picked file cannot be read, as Save does when it cannot write, rather than acting canceled', async () => {
    const unreadable = new File(['<svg/>'], 'gone.svg');
    vi.spyOn(unreadable, 'text').mockRejectedValue(new DOMException('The file is gone', 'NotFoundError'));
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
      Object.defineProperty(this, 'files', { value: [unreadable] });
      this.dispatchEvent(new Event('change'));
    });
    const danger = vi.spyOn(toast, 'danger');
    const t = { scene: sceneWithOneShape(), setFilename: vi.fn(), showFirstPage: vi.fn(), leaveMode: vi.fn() };
    await openSvgFile(t);
    expect(danger).toHaveBeenLastCalledWith('“gone.svg” was not opened', expect.objectContaining({ description: 'The file is gone' }));
    await importSvgFile(t.scene);
    expect(danger).toHaveBeenLastCalledWith('“gone.svg” was not imported', expect.objectContaining({ description: 'The file is gone' }));
    expect(contentRoots(t.scene)).toEqual([asNodeId('old')]);
  });
});

describe('reads still pending when the document changes', () => {
  afterEach(() => vi.restoreAllMocks());

  /** Each picker that opens takes the next of `files` in turn; null cancels it. */
  const picks = (...files: (File | null)[]): void => {
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
      const file = files.shift() ?? null;
      Object.defineProperty(this, 'files', { value: file ? [file] : [] });
      this.dispatchEvent(new Event(file ? 'change' : 'cancel'));
    });
  };
  /** A file whose text arrives only when `resolve` or `reject` is called. */
  const slow = (name: string, text: string) => {
    const file = new File([text], name, { type: 'image/svg+xml' });
    let resolve!: () => void;
    let reject!: (err: Error) => void;
    const reading = new Promise<string>((res, rej) => { resolve = () => res(text); reject = rej; });
    const read = vi.spyOn(file, 'text').mockReturnValue(reading);
    return { file, resolve, reject, accepted: () => vi.waitFor(() => expect(read).toHaveBeenCalled()) };
  };
  const ready = (name: string, text: string) => new File([text], name, { type: 'image/svg+xml' });
  const target = (scene = sceneWithOneShape()) => ({ scene, setFilename: vi.fn(), showFirstPage: vi.fn(), leaveMode: vi.fn() });
  /** What New does to the open and import requests. */
  const replaceAsNew = (scene: ReturnType<typeof sceneWithOneShape>): void => {
    svgOpenOrder(scene).drop();
    documentReplacements(scene).advance();
  };
  const ONE = '<rect x="1" y="1" width="5" height="5"/>';

  it('opens a first file still reading when a second Open is canceled', async () => {
    const first = slow('first.svg', svg(TWO));
    picks(first.file, null);
    const t = target();
    const opening = openSvgFile(t);
    await first.accepted();
    await openSvgFile(t);
    first.resolve();
    await opening;
    expect(t.setFilename).toHaveBeenCalledWith('first.svg');
    expect(contentRoots(t.scene)).toHaveLength(2);
  });

  it('adds nothing, and says nothing, for an import pending across New', async () => {
    const danger = vi.spyOn(toast, 'danger');
    const read = slow('art.svg', svg(TWO));
    const failing = slow('gone.svg', svg(TWO));
    picks(read.file, failing.file);
    const scene = sceneWithOneShape();
    const importing = importSvgFile(scene);
    await read.accepted();
    const failingImport = importSvgFile(scene);
    await failing.accepted();
    replaceAsNew(scene);
    read.resolve();
    failing.reject(new Error('The file is gone'));
    await Promise.all([importing, failingImport]);
    expect(contentRoots(scene)).toEqual([asNodeId('old')]);
    expect(danger).not.toHaveBeenCalled();
  });

  it('adds nothing for an import pending across an Open that lands', async () => {
    const read = slow('art.svg', svg(ONE));
    picks(read.file, ready('doc.svg', svg(TWO)));
    const t = target();
    const importing = importSvgFile(t.scene);
    await read.accepted();
    await openSvgFile(t);
    read.resolve();
    await importing;
    expect(t.setFilename).toHaveBeenCalledWith('doc.svg');
    expect(contentRoots(t.scene)).toHaveLength(2);
  });

  it('lands an import pending across an Open that is canceled or cannot be read', async () => {
    vi.spyOn(toast, 'danger').mockImplementation(() => '');
    const read = slow('art.svg', svg(ONE));
    picks(read.file, null, ready('broken.svg', '<svg xmlns="http://www.w3.org/2000/svg"><rect'));
    const t = target();
    const importing = importSvgFile(t.scene);
    await read.accepted();
    await openSvgFile(t);
    await openSvgFile(t);
    read.resolve();
    await importing;
    expect(contentRoots(t.scene)).toHaveLength(2);
    expect(contentRoots(t.scene)[0]).toBe(asNodeId('old'));
  });

  it('lands two imports pending at once', async () => {
    const a = slow('a.svg', svg(ONE));
    const b = slow('b.svg', svg(ONE));
    picks(a.file, b.file);
    const scene = sceneWithOneShape();
    const first = importSvgFile(scene);
    await a.accepted();
    const second = importSvgFile(scene);
    await b.accepted();
    b.resolve();
    a.resolve();
    await Promise.all([first, second]);
    expect(contentRoots(scene)).toHaveLength(3);
  });
});
