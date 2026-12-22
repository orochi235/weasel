import { expect, it } from 'vitest';
import { formatUnit, IMPERIAL_INCHES, resolveUnit, systemNameOf } from './units';
import { qty } from './view';
import { tag } from './quantity';
import { unit } from './kinds/measure';
import { scaleBar } from './scaleBar';

const axes = { base: 'up', units: { up: 1, down: -1 } };

it('measures reflected scopes and reversed units as distances', () => {
  const root = { system: axes };
  const reflected = { ...root, scale: -1 };
  expect(scaleBar({ scopes: [root, reflected], pxPerUnit: 10 })).toEqual(scaleBar({ scopes: [root], pxPerUnit: 10 }));
  expect(scaleBar({ scopes: [root], pxPerUnit: 2, lengths: [{ value: 10, unit: 'down' }] }))
    .toMatchObject({ px: 20, length: 10, label: '10up' });
});

it('includes round lengths at an exact decimal fit', () => {
  const scopes = [{ system: { base: 'm', units: { m: 1, dm: 0.1 } } }];
  expect(scaleBar({ scopes, pxPerUnit: 100, maxPx: 2 }).px).toBe(2);
  expect(scaleBar({ scopes, pxPerUnit: 100, maxPx: 1.99 }).px).toBe(1);
});
