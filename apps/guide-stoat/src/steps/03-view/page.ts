import type { PlacedPage } from '@weasel-js/core';

/** The canvas's size in CSS pixels. */
export const CANVAS = { width: 560, height: 320 };
/** The page: a sheet 600 by 300 world units, its top-left corner at the world origin. */
export const PAGE: PlacedPage = { id: 'page-1', index: 0, x: 0, y: 0, width: 600, height: 300 };
/** How far the view may pan: the page with 200 world units around it. */
export const PAN_LIMIT = { x: -200, y: -200, width: 1000, height: 700 };
