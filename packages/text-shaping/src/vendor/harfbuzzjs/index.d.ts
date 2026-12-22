import type { Buffer, Face, HarfBuzzModule } from 'harfbuzzjs';

export * from 'harfbuzzjs';
/** Binds every export to `module`; call once, before any other. */
export function init(module: HarfBuzzModule): void;
export function withBuffer<T>(use: (buffer: Buffer) => T): T;
export function withBufferText<T>(
  text: string, use: (add: (buffer: Buffer, start: number, end: number) => void) => T,
): T;
export function faceGlyphCount(face: Face): number;
