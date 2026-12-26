import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createPageRun, pagesBounds, placedPagesOf } from '@weasel-js/core';
import { createBlankScene } from './document';
import { LARGE, LARGE_PAGE_SIZE } from '../36-large/large';
import { OVERVIEW } from '../31-themes/shell';
import { Stoat } from './Stoat';

const held = vi.hoisted(() => ({
  scene: null as null | ReturnType<typeof import('./document').createStoatScene>,
  overview: null as ReturnType<typeof import('./overview').useOverview>['overview'],
}));
vi.mock('./document', async (original) => {
  const real = await original<typeof import('./document')>();
  return { ...real, createStoatScene: () => (held.scene = real.createStoatScene()) };
});
vi.mock('./overview', async (original) => {
  const real = await original<typeof import('./overview')>();
  return {
    useOverview: (run: Parameters<typeof real.useOverview>[0]) => {
      const answer = real.useOverview(run);
      held.overview = answer.overview;
      return answer;
    },
  };
});

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** The large document's pages, with none of its boxes. */
function largePages() {
  const scene = createBlankScene();
  const pages = Array.from({ length: LARGE.pages }, (_, i) => ({ id: `page-${i + 1}`, ...LARGE_PAGE_SIZE }));
  createPageRun(scene, pages, { layer: 'boxes', pasteboard: true });
  return scene.toJSON();
}

it('shows every page of the large document in the overview, and zooms there one step at a time', () => {
  const view = render(<Stoat />);
  act(() => held.scene!.loadState(largePages()));
  const run = pagesBounds(placedPagesOf(held.scene!))!;
  const fitted = held.overview!.getView();
  expect(fitted.x).toBeLessThan(run.x);
  expect(fitted.y).toBeLessThan(run.y);
  expect(fitted.x + OVERVIEW.width / fitted.scale.x).toBeGreaterThan(run.x + run.width);
  expect(fitted.y + OVERVIEW.height / fitted.scale.y).toBeGreaterThan(run.y + run.height);

  const canvas = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
  const wheel = (deltaY: number) => fireEvent.wheel(canvas, { ctrlKey: true, deltaY, clientX: 120, clientY: 65 });
  const scale = () => held.overview!.getView().scale.x;
  wheel(-10);
  const step = scale() / fitted.scale.x;
  expect(step).toBeGreaterThan(1);
  expect(step).toBeLessThan(1.5);
  wheel(10);
  expect(scale()).toBeCloseTo(fitted.scale.x, 9);
  wheel(100);
  expect(scale()).toBeCloseTo(fitted.scale.x, 9);
});
