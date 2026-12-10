import { createLatest, createPart } from '@weasel-js/registry';
import type { DrawScene } from './drawDocument';

/** Tracks pending SVG Open requests for each document. */
export const svgOpenOrder = createPart((_scene: DrawScene) => createLatest());
