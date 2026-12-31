import { describe, expect, it, vi } from 'vitest';
import { fitMarksToContent } from '../markModel/markContent';
import { createMarkStore } from '../records/store';
import type { AnnotationTargetInfo, CaptureSource } from '../types';
import { capturePlan, captureTarget, composeCaptureSvg } from './capture';

const SVG_BASE = '<svg viewBox="0 0 100 60"><rect width="100" height="60" fill="#f00"/></svg>';

function targets(): AnnotationTargetInfo[] {
  return [
    {
      id: 'flat',
      content: { width: 100, height: 60 },
      base: (): CaptureSource => ({ kind: 'svg', markup: SVG_BASE }),
    },
    { id: 'bare', content: { width: 100, height: 60 } },
  ];
}

describe('a target that can be captured', () => {
  it('reports every target, in declaration order, base or no base', () => {
    const store = createMarkStore({ targets });
    expect(store.targets().map((t) => t.id)).toEqual(['flat', 'bare']);
    expect(store.targets()[1]?.base).toBeUndefined();
  });

  it('does not call a target base until a capture asks for it', () => {
    const base = vi.fn((): CaptureSource => ({ kind: 'svg', markup: SVG_BASE }));
    const store = createMarkStore({
      targets: () => [{ id: 'flat', content: { width: 100, height: 60 }, base }],
    });
    store.add({ target: 'flat', kind: 'rect', frac: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 } });
    store.query();
    store.targets();
    expect(base).not.toHaveBeenCalled();
  });
});

describe('which route an export takes', () => {
  const svg: CaptureSource = { kind: 'svg', markup: SVG_BASE };
  const image: CaptureSource = { kind: 'image', src: 'data:image/png;base64,AA' };

  // The two rasterizing halves are browser-only and are asserted in
  // `tests/visual/annotations-capture.spec.ts`. jsdom's canvas has no 2D
  // context, so a test of them here could not fail for the right reason.
  it('stays vector for an SVG format, whatever the base is', () => {
    expect(capturePlan(svg, 'svg')).toBe('svg-document');
    expect(capturePlan(image, 'svg')).toBe('svg-document');
    expect(capturePlan(undefined, 'svg')).toBe('svg-document');
  });

  it('nests an SVG base rather than rasterizing it twice', () => {
    expect(capturePlan(svg, 'png')).toBe('svg-document');
  });

  it('stacks rasters for a raster base, or for no base at all', () => {
    expect(capturePlan(image, 'png')).toBe('raster-stack');
    expect(capturePlan({ kind: 'canvas', canvas: {} as HTMLCanvasElement }, 'png')).toBe(
      'raster-stack',
    );
    expect(capturePlan(undefined, 'png')).toBe('raster-stack');
  });
});

describe('the composed document', () => {
  const draw = { content: { width: 100, height: 60 }, config: {} };

  function sceneWithMark() {
    const store = createMarkStore({ targets });
    store.add({ target: 'flat', kind: 'rect', frac: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 } });
    return store.openScene('flat');
  }

  it('frames the content box, and carries the scale as width and height', () => {
    const out = composeCaptureSvg({ scene: sceneWithMark(), draw, scale: 4 });
    expect(out).toContain('viewBox="0 0 100 60"');
    expect(out).toContain('width="400"');
    expect(out).toContain('height="240"');
  });

  it('nests the base and re-frames it onto the content box', () => {
    const out = composeCaptureSvg({
      base: { kind: 'svg', markup: SVG_BASE },
      scene: sceneWithMark(),
      draw,
      scale: 2,
    });
    // Scale 2, so the outer viewport is 200x120 and the base's own 100x60 is
    // unambiguously the re-framing rather than a coincidence.
    expect(out).toContain('fill="#f00"');
    expect(out).toMatch(/<svg[^>]*x="0"[^>]*y="0"[^>]*width="100"[^>]*height="60"/);
    expect(out).toContain('#e5484d');
  });

  it('re-frames a base whose declared size disagrees with its viewBox', () => {
    const out = composeCaptureSvg({
      base: { kind: 'svg', markup: '<svg viewBox="0 0 100 60" width="520"><rect/></svg>' },
      scene: sceneWithMark(),
      draw,
      scale: 1,
    });
    expect(out).not.toContain('width="520"');
  });

  it('scales a base with no viewBox from the size it declares', () => {
    const out = composeCaptureSvg({
      base: { kind: 'svg', markup: '<svg width="800px" height="600"><rect/></svg>' },
      scene: sceneWithMark(),
      draw,
      scale: 1,
    });
    const nested = (out.match(/<svg[^>]*>/g) ?? []).find((tag) =>
      tag.includes('viewBox="0 0 800 600"'),
    );
    expect(nested).toMatch(/width="100"/);
  });

  it('exports marks on transparency when a target hands over no base', () => {
    const out = composeCaptureSvg({ scene: sceneWithMark(), draw, scale: 1 });
    expect(out).toContain('#e5484d');
    expect(out.match(/<svg/g)).toHaveLength(2);
  });

  it('embeds a raster base as an image, warning when it is only a reference', () => {
    const warn = vi.fn();
    const out = composeCaptureSvg({
      base: { kind: 'image', src: 'https://example.test/brick.png' },
      scene: sceneWithMark(),
      draw,
      scale: 1,
      onWarn: warn,
    });
    expect(out).toContain('https://example.test/brick.png');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('not self-contained'));
  });

  it('refuses markup that is not an SVG document', () => {
    expect(() =>
      composeCaptureSvg({
        base: { kind: 'svg', markup: '<div>not svg</div>' },
        scene: sceneWithMark(),
        draw,
        scale: 1,
      }),
    ).toThrow(/not an <svg> document/);
  });
});

describe('capturing through the store', () => {
  it('rejects a target the instrument does not declare', async () => {
    const store = createMarkStore({ targets });
    await expect(store.capture('nope')).rejects.toThrow(/no annotation target/);
  });

  it('sizes the export by the content box its base measured, over the one the target gave', async () => {
    const store = createMarkStore({
      targets: () => [
        {
          id: 'grows',
          content: { width: 100, height: 60 },
          base: (): CaptureSource => ({
            kind: 'svg',
            markup: SVG_BASE,
            content: { width: 100, height: 300 },
          }),
        },
      ],
    });
    const result = await store.capture('grows', { format: 'svg', scale: 1 });
    expect([result.width, result.height]).toEqual([100, 300]);
    expect(await result.blob.text()).toContain('viewBox="0 0 100 300"');
  });

  /** A target whose base waits until `resolve` runs, with what that base will report as its content box. */
  function pendingBase(content?: { width: number; height: number }) {
    let resolve: () => void = () => {};
    const base = () =>
      new Promise<CaptureSource>((r) => {
        resolve = () => r({ kind: 'svg', markup: SVG_BASE, ...(content ? { content } : {}) });
      });
    return { base, resolve: () => resolve() };
  }
  const label = (title: string, x = 0.1, y = 0.1) =>
    ({ target: 'slow', kind: 'text', title, frac: { x, y, width: 0.2, height: 0.1 } }) as const;

  it('exports the marks there when it was asked for, whatever changes while its base is pending', async () => {
    const pending = pendingBase();
    const store = createMarkStore({
      targets: () => [{ id: 'slow', content: { width: 300, height: 200 }, base: pending.base }],
    });
    const kept = store.add(label('kept'));
    const exported = store.capture('slow', { format: 'svg', scale: 1 });
    store.add(label('late'));
    store.update(kept, { title: 'renamed' });
    pending.resolve();
    const svg = await (await exported).blob.text();
    expect(svg).toContain('kept');
    expect(svg).not.toContain('late');
    expect(svg).not.toContain('renamed');
  });

  it('leaves the export in the box it was asked in when the live scene is refitted while its base is pending', async () => {
    const pending = pendingBase();
    const store = createMarkStore({
      targets: () => [{ id: 'slow', content: { width: 300, height: 200 } }],
    });
    store.add(label('centre', 0.5, 0.5));
    const scene = store.openScene('slow');
    const draw = { content: { width: 300, height: 200 }, config: {} };
    const exported = captureTarget(
      { target: 'slow', scene, draw, base: pending.base },
      { format: 'svg', scale: 1 },
    );
    fitMarksToContent(scene, { width: 900, height: 600 });
    pending.resolve();
    const svg = await (await exported).blob.text();
    expect(svg).toMatch(/<text[^>]*\bx="150"/);
    expect(svg).toMatch(/<text[^>]*\by="100"/);
  });

  it("keeps each mark at its fraction of a content box the base measured anew, and leaves the live scene's alone", async () => {
    const pending = pendingBase({ width: 600, height: 400 });
    const store = createMarkStore({
      targets: () => [{ id: 'slow', content: { width: 300, height: 200 }, base: pending.base }],
    });
    store.add(label('centre', 0.5, 0.5));
    const exported = store.capture('slow', { format: 'svg', scale: 1 });
    pending.resolve();
    const svg = await (await exported).blob.text();
    expect(svg).toContain('viewBox="0 0 600 400"');
    expect(svg).toMatch(/<text[^>]*\bx="300"/);
    expect(svg).toMatch(/<text[^>]*\by="200"/);
    const live = store.openScene('slow');
    expect([...live.renderOrderNodes()].map((n) => [n.pose.x, n.pose.y])).toEqual([[150, 100]]);
  });
});
