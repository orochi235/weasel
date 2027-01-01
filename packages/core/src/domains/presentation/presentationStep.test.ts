import { describe, expect, it, vi } from 'vitest';
import { layoutPages } from 'core/pages/pages';
import { fitViewToPage } from 'core/pages/fitViewToPage';
import type { View } from 'core/viewport/view';
import { createCanvasCamera, pageShown, requestedPage, stepPresentation, stepTarget, type PresentationCamera } from './presentationStep';
import type { FitViewToBoundsOptions } from 'core/viewport/fitViewToBounds';

const PAGES = layoutPages([
  { id: 'a', width: 400, height: 300 },
  { id: 'b', width: 400, height: 300 },
  { id: 'c', width: 400, height: 300 },
]);
const DIMS = { width: 800, height: 600 };
const HOME: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function camera(start: View = HOME) {
  let view = start;
  const shown: { to: View; animated: boolean }[] = [];
  const cam: PresentationCamera = {
    get: () => view,
    dims: () => DIMS,
    show: (to, animate) => {
      view = to;
      shown.push({ to, animated: animate !== null });
    },
  };
  return { cam, shown };
}

const fitted = (index: number) => fitViewToPage(PAGES[index]!, DIMS, HOME)!;

it('preserves the pending zoom constraint when stepping during a glide', () => {
  const pages = layoutPages([
    { id: 'large', width: 3200, height: 2400 },
    { id: 'small', width: 400, height: 300 },
  ]);
  const fit = { zoom: 'out', padding: 0 } as const;
  const { cam, shown } = camera();
  cam.target = () => fitViewToPage(pages[0]!, DIMS, HOME, fit);
  expect(stepPresentation(cam, pages, { by: 1 }, { fit })?.id).toBe('small');
  expect(shown[0]?.to.scale).toEqual({ x: 0.25, y: 0.25 });
});

describe('requestedPage', () => {
  it('steps along the order from the current page, and names pages by id, index and end', () => {
    expect(requestedPage(PAGES, PAGES[0]!, { by: 1 })?.id).toBe('b');
    expect(requestedPage(PAGES, PAGES[2]!, { by: 1 })).toBeNull();
    expect(requestedPage(PAGES, PAGES[2]!, { by: 1 }, true)?.id).toBe('a');
    expect(requestedPage(PAGES, null, { by: -1 })?.id).toBe('c');
    expect(requestedPage(PAGES, null, { to: 'c' })?.id).toBe('c');
    expect(requestedPage(PAGES, null, { to: 1 })?.id).toBe('b');
    expect(requestedPage(PAGES, null, { to: 'last' })?.id).toBe('c');
    expect(requestedPage(PAGES, null, { to: 'first' })?.id).toBe('a');
    expect(requestedPage(PAGES, null, { end: 'last' })?.id).toBe('c');
    expect(requestedPage(PAGES, null, { end: 'first' })?.id).toBe('a');
  });

  it("names a page whose id is 'first' or 'last' by that id, and its end by `end`", () => {
    const pages = PAGES.map((p, i) => ({ ...p, id: ['x', 'last', 'first'][i]! }));
    expect(requestedPage(pages, null, { to: 'first' })?.id).toBe('first');
    expect(requestedPage(pages, null, { to: 'last' })?.id).toBe('last');
    expect(requestedPage(pages, null, { end: 'first' })?.id).toBe('x');
    expect(requestedPage(pages, null, { end: 'last' })?.id).toBe('first');
    expect(requestedPage(PAGES, null, { to: 'z' })).toBeNull();
  });
});

describe('stepPresentation', () => {
  it('fits the next page from the one in view, gliding by default', () => {
    const { cam, shown } = camera(fitted(0));
    expect(stepPresentation(cam, PAGES, { by: 1 })?.id).toBe('b');
    expect(shown).toEqual([{ to: fitted(1), animated: true }]);
    expect(stepPresentation(cam, PAGES, { by: 1 })?.id).toBe('c');
  });

  it('cuts when animate is false, and moves nothing past the end', () => {
    const { cam, shown } = camera(fitted(2));
    expect(stepPresentation(cam, PAGES, { by: 1 }, { animate: false })).toBeNull();
    expect(stepPresentation(cam, PAGES, { to: 'first' }, { animate: false })?.id).toBe('a');
    expect(shown).toEqual([{ to: fitted(0), animated: false }]);
  });

  it('steps on from where a glide in flight is heading', () => {
    const { cam } = camera(fitted(0));
    cam.target = () => fitted(1);
    expect(stepPresentation(cam, PAGES, { by: 1 })?.id).toBe('c');
  });

  it('moves nothing before the viewport can be measured', () => {
    const { cam, shown } = camera();
    cam.dims = () => null;
    expect(stepPresentation(cam, PAGES, { by: 1 })).toBeNull();
    expect(shown).toEqual([]);
  });
});

describe('createCanvasCamera', () => {
  it('steps through identical fits across fresh cameras and follows the live view after a pan', () => {
    const [a, b, c] = PAGES;
    const pages = [a!, { ...b!, x: a!.x, y: a!.y }, c!];
    const fit = { zoom: 'keep' } as const;
    const opts = { fit, animate: false } as const;
    let view = fitViewToPage(a!, DIMS, HOME, fit)!;
    const canvas = {
      getView: () => view, getSurfaceRect: () => DIMS,
      setView: (next: View) => { view = next; },
      animateView: vi.fn(), viewAnimationTarget: () => null,
    };
    const step = (by: number) => stepPresentation(createCanvasCamera(canvas), pages, { by }, opts)?.id;
    expect(step(1)).toBe('b');
    expect(stepTarget(createCanvasCamera(canvas), pages, { by: 1 }, false, fit)?.id).toBe('c');
    expect(step(1)).toBe('c');
    expect(step(-1)).toBe('b');
    expect(step(-1)).toBe('a');
    expect(step(1)).toBe('b');
    expect(stepTarget(createCanvasCamera(canvas), [a!, c!], { by: 1 }, false, fit)?.id).toBe('c');
    view = fitViewToPage(c!, DIMS, HOME, fit)!;
    expect(step(1)).toBeUndefined();
  });

  it("drives a canvas handle, stepping on from the canvas's glide target while it animates", () => {
    let view = fitted(0);
    let target: View | null = null;
    const canvas = {
      getView: () => view,
      getSurfaceRect: () => DIMS,
      setView: vi.fn((v: View) => { view = v; }),
      animateView: vi.fn((to: View) => { target = to; }),
      viewAnimationTarget: () => target,
    };
    const cam = createCanvasCamera(canvas);
    expect(stepPresentation(cam, PAGES, { by: 1 })?.id).toBe('b');
    expect(canvas.animateView).toHaveBeenCalledWith(fitted(1), {});
    // The view has not moved yet; the second press steps on from where the first is heading.
    expect(stepPresentation(cam, PAGES, { by: 1 })?.id).toBe('c');
    target = null;
    expect(stepPresentation(cam, PAGES, { to: 0 }, { animate: false })?.id).toBe('a');
    expect(canvas.setView).toHaveBeenCalledWith(fitted(0));
  });

  it('steps on from a glide it did not start, even one that cut its own short', () => {
    let target: View | null = null;
    const canvas = {
      getView: () => fitted(0),
      getSurfaceRect: () => DIMS,
      setView: vi.fn(),
      // A glide started over another cancels it without calling its onDone.
      animateView: vi.fn((to: View) => { target = to; }),
      viewAnimationTarget: () => target,
    };
    const cam = createCanvasCamera(canvas);
    stepPresentation(cam, PAGES, { to: 2 });
    canvas.animateView(fitted(0));
    expect(cam.target?.()).toEqual(fitted(0));
    expect(stepPresentation(cam, PAGES, { by: 1 })?.id).toBe('b');
  });
});

describe('stepping past a small page between larger ones', () => {
  // A narrow page between two wide ones: fitted, it shows more of each neighbor than of itself.
  const RUN = layoutPages([
    { id: 'a', width: 600, height: 400 },
    { id: 'n', width: 100, height: 400 },
    { id: 'c', width: 600, height: 400 },
  ], { gap: 20 });
  const WIDE = { width: 1000, height: 400 };
  function cam(start: View) {
    let view = start;
    const c: PresentationCamera = { get: () => view, dims: () => WIDE, show: (to) => { view = to; } };
    return { c, pan: (dx: number) => { view = { ...view, x: view.x + dx }; } };
  }
  const fits: Array<[string, FitViewToBoundsOptions | undefined]> = [
    ['the default fit', undefined],
    ['a scale clamp', { maxScale: 0.5 }],
    ["mode 'fill'", { mode: 'fill', padding: 0 }],
    ["zoom 'keep'", { zoom: 'keep' }],
  ];

  it.each(fits)('steps on from the page it fitted, forward and back, under %s', (_, fit) => {
    const { c } = cam(fitViewToPage(RUN[0]!, WIDE, HOME, fit)!);
    expect(stepPresentation(c, RUN, { by: 1 }, { fit, animate: false })?.id).toBe('n');
    expect(stepPresentation(c, RUN, { by: 1 }, { fit, animate: false })?.id).toBe('c');
    expect(stepPresentation(c, RUN, { by: -1 }, { fit, animate: false })?.id).toBe('n');
    expect(stepPresentation(c, RUN, { by: -1 }, { fit, animate: false })?.id).toBe('a');
  });

  it('steps on from the page a glide in flight is fitting', () => {
    const { c } = cam(fitViewToPage(RUN[0]!, WIDE, HOME)!);
    c.target = () => fitViewToPage(RUN[1]!, WIDE, HOME);
    expect(stepTarget(c, RUN, { by: 1 })?.id).toBe('c');
  });

  it('steps on from the page most in view after a pan', () => {
    const { c, pan } = cam(fitViewToPage(RUN[1]!, WIDE, HOME)!);
    pan(500);
    expect(stepTarget(c, RUN, { by: 1 })).toBeNull();
    expect(stepTarget(c, RUN, { by: -1 })?.id).toBe('n');
  });
});

describe('a page the fit cannot show', () => {
  it('is no step target, so the action stays off and its key falls through', () => {
    const run = layoutPages([{ id: 'z', width: 0, height: 0 }, { id: 'b', width: 400, height: 300 }]);
    const { cam } = camera();
    expect(stepTarget(cam, run, { end: 'first' })).toBeNull();
    expect(stepTarget(cam, run, { end: 'last' })?.id).toBe('b');
  });
});



it('publishes the page tie-break before notifying the camera', () => {
  const pages = [PAGES[0]!, { ...PAGES[0]!, id: 'same-fit' }];
  const { cam } = camera();
  const show = cam.show;
  const observed: Array<string | undefined> = [];
  cam.show = (view, animate) => {
    show(view, animate);
    observed.push(pageShown(pages, cam)?.id);
  };
  stepPresentation(cam, pages, { to: 0 });
  stepPresentation(cam, pages, { to: 1 });
  expect(observed).toEqual(['a', 'same-fit']);
});
