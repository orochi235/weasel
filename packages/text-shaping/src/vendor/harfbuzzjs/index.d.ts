import type { Buffer, HarfBuzzModule } from 'harfbuzzjs';

export * from 'harfbuzzjs';
/** Binds every export to `module`; call once, before any other. */
export function init(module: HarfBuzzModule): void;
export function withBuffer<T>(use: (buffer: Buffer) => T): T;
