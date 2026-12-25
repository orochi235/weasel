import { describe, expect, it } from 'vitest';
import { PathBuilder, type PolygonPath } from '@weasel-js/geom';
import type { ActionDeps } from '@weasel-js/routing';
import type { EditAnchorsDep, PathEditExtension, PathEditTarget } from '@weasel-js/core';
import { markUnder } from './pathEditMarks';

const path = new PathBuilder().moveTo(0, 0).lineTo(10, 0).build() as PolygonPath;

/** An editAnchors dep with one path open and `ext` installed. */
const depWith = (ext: PathEditExtension): EditAnchorsDep => ({
  editingId: 'p',
  extensions: [ext],
  getNodeShape: () => ({ pose: path, data: null }),
  getEditablePath: () => path,
} as unknown as EditAnchorsDep);

describe('markUnder', () => {
  it('hands markAt the view\'s scale, and none with no view to read', () => {
    const seen: (PathEditTarget['scale'])[] = [];
    const dep = depWith({ id: 'ext', markAt: (target) => { seen.push(target.scale); return -1; } });
    const view = { x: 0, y: 0, scale: { x: 3, y: 3 } };
    markUnder(dep, { view: { get: () => view } } as unknown as ActionDeps, 1, 1);
    markUnder(dep, undefined, 1, 1);
    expect(seen).toEqual([{ x: 3, y: 3 }, undefined]);
  });
});
