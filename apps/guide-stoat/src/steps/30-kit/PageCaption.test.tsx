import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { PlacedPage, SceneCanvasApi } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { PageCaption } from './PageCaption';

afterEach(cleanup);

const PAGE = { id: 'page-1', index: 0, x: 0, y: 0, width: 600, height: 300 } as unknown as PlacedPage;

it.each<[string, View, Record<string, string>]>([
  ['y-down', { x: 0, y: 0, scale: { x: 1, y: 1 } }, { '--at-x': '0px', '--at-y': '0px', '--paper-w': '600px', '--paper-h': '300px' }],
  ['y-up', { x: 0, y: 0, scale: { x: 1, y: -1 } }, { '--at-x': '0px', '--at-y': '-300px', '--paper-w': '600px', '--paper-h': '300px' }],
  ['mirrored', { x: 0, y: 0, scale: { x: -2, y: 2 } }, { '--at-x': '-1200px', '--at-y': '0px', '--paper-w': '1200px', '--paper-h': '600px' }],
])('places the caption at the paper\'s top-left on screen, at its size, in a %s view', (_name, view, props) => {
  const canvas = { getView: () => view, subscribeView: () => () => {} } as unknown as SceneCanvasApi;
  const { container } = render(<PageCaption canvas={canvas} page={PAGE} />);
  const el = container.querySelector<HTMLElement>('.stoat-page-caption')!;
  for (const [name, value] of Object.entries(props)) expect(el.style.getPropertyValue(name)).toBe(value);
});
