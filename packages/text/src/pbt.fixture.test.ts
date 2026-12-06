import { expect, it } from 'vitest';
import { registerPropertyFont } from './pbt.fixture';

it('registerPropertyFont leaves fetch and createImageBitmap as it found them', async () => {
  const held = { fetch: globalThis.fetch, createImageBitmap: globalThis.createImageBitmap };
  await registerPropertyFont();
  expect(globalThis.fetch).toBe(held.fetch);
  expect(globalThis.createImageBitmap).toBe(held.createImageBitmap);
});

it('registerPropertyFont leaves a global it found absent absent', async () => {
  const held = Object.getOwnPropertyDescriptor(globalThis, 'createImageBitmap');
  delete (globalThis as { createImageBitmap?: unknown }).createImageBitmap;
  try {
    await registerPropertyFont();
    expect('createImageBitmap' in globalThis).toBe(false);
  } finally {
    if (held) Object.defineProperty(globalThis, 'createImageBitmap', held);
  }
});

it('overlapping registerPropertyFont calls leave fetch and createImageBitmap as they found them', async () => {
  const held = { fetch: globalThis.fetch, createImageBitmap: globalThis.createImageBitmap };
  await Promise.all([registerPropertyFont(), registerPropertyFont()]);
  expect(globalThis.fetch).toBe(held.fetch);
  expect(globalThis.createImageBitmap).toBe(held.createImageBitmap);
});
