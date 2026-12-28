import { expect, it } from 'vitest';
import { withFeaturesAt } from './featureVariations';

function layoutWithSwap(alternate: number, scripts: number): Uint8Array {
  const bytes = new Uint8Array(Math.max(alternate + 6, scripts + 2));
  const v = new DataView(bytes.buffer);
  v.setUint32(0, 0x00010001);
  v.setUint16(4, scripts);
  v.setUint16(6, 14);
  v.setUint16(8, 60);
  v.setUint32(10, 64);
  v.setUint16(14, 2);
  v.setUint32(16, 0x6b65726e); // kern
  v.setUint16(20, 14);
  v.setUint32(22, 0x73733031); // ss01
  v.setUint16(26, 18);
  v.setUint16(32, 4);
  v.setUint16(38, 256);
  v.setUint32(64, 0x00010000);
  v.setUint32(68, 1);
  v.setUint32(76, 16);
  v.setUint32(80, 0x00010000);
  v.setUint16(84, 1);
  v.setUint32(88, alternate - 80);
  v.setUint16(alternate + 2, 1);
  v.setUint16(alternate + 4, 7);
  return bytes;
}

it.each([[100, 65534], [66000, 56]])('settles a feature beside stylistic-set parameters at offsets %i and %i', (alternate, scripts) => {
  const cut = withFeaturesAt(layoutWithSwap(alternate, scripts), []);
  const v = new DataView(cut.buffer);
  expect(v.getUint32(0) === 0x00010000 || v.getUint32(10) === 0).toBe(true);
  const list = v.getUint16(6);
  const kern = list + v.getUint16(list + 6);
  const ss01 = list + v.getUint16(list + 12);
  expect(v.getUint16(kern + 2)).toBe(1);
  expect(v.getUint16(kern + 4)).toBe(7);
  expect(v.getUint16(ss01 + v.getUint16(ss01) + 2)).toBe(256);
});
