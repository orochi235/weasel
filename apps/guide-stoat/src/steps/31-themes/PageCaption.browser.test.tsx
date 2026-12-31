import { fireEvent, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { page as browserPage } from 'vitest/browser';
import type { PlacedPage, SceneCanvasApi } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { PageCaption } from '../30-kit/PageCaption';
import { atHome, eachOnCleanPage } from './Stoat.fixture';

eachOnCleanPage(browserPage);

it('holds a long page name to the paper as the view zooms, and drops it when the paper has no room', () => {
  const page: PlacedPage = { id: 'p', index: 0, x: 0, y: 0, width: 600, height: 300, name: 'A page whose name runs on for a while' };
  const viewAt = (scale: number): View => ({ x: 0, y: 0, scale: { x: scale, y: scale } });
  let place: (view: View) => void = () => {};
  const canvas = {
    getView: () => viewAt(1),
    subscribeView: (listener: (view: View) => void) => {
      place = listener;
      return () => {};
    },
  } as unknown as SceneCanvasApi;
  const view = render(
    <div className="stoat-stage" style={{ width: 560, height: 320 }}><PageCaption canvas={canvas} page={page} /></div>,
  );
  const stage = view.container.querySelector('.stoat-stage')!.getBoundingClientRect();
  const caption = view.container.querySelector<HTMLElement>('.stoat-page-caption')!;
  /** How far the caption's box reaches from the paper's corner. */
  const reach = () => {
    const box = caption.getBoundingClientRect();
    return { right: box.right - stage.left, bottom: box.bottom - stage.top };
  };
  expect(caption.scrollWidth).toBe(caption.clientWidth);
  const whole = caption.clientWidth;
  expect(whole).toBeGreaterThan(100);

  place(viewAt(0.2));
  expect(caption.clientWidth).toBeLessThan(whole);
  expect(caption.clientWidth).toBeGreaterThan(0);
  expect(reach().right).toBeLessThanOrEqual(120);
  expect(reach().bottom).toBeLessThanOrEqual(60);

  place(viewAt(0.01));
  expect(caption.clientWidth * caption.clientHeight).toBe(0);
});

it("hides a page's name with the page, or with the run of pages, and undo brings it back", async () => {
  const { view, button, tab } = await atHome();
  const captions = () => [...view.container.querySelectorAll('.stoat-page-caption')].map((el) => el.textContent);
  expect(captions()).toEqual(['Page 1', 'Page 2']);
  tab('Paint order');
  const [run, first] = await view.findAllByRole('checkbox', { name: /^Show .* \(page( run)?\)$/ });
  fireEvent.click(first);
  await expect.poll(captions).toEqual(['Page 2']);
  fireEvent.click(button('Undo'));
  await expect.poll(captions).toEqual(['Page 1', 'Page 2']);
  fireEvent.click(run);
  await expect.poll(captions).toEqual([]);
  fireEvent.click(button('Undo'));
  await expect.poll(captions).toEqual(['Page 1', 'Page 2']);
});
