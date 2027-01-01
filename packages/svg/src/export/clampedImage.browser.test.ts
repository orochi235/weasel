import { expect, it } from 'vitest';
import { serializeSvg } from '../index';
import { imageLeavesOf } from './commandLeaves';

it('keeps translucent clamped pixels continuous across a fractional crop boundary', async () => {
  const source = new OffscreenCanvas(2, 2);
  const sourceCtx = source.getContext('2d')!;
  sourceCtx.fillStyle = 'rgba(255, 0, 0, 0.5)';
  sourceCtx.fillRect(0, 0, 2, 2);
  const bitmap = source.transferToImageBitmap();
  try {
    const nodes = imageLeavesOf({
      kind: 'image', image: bitmap, x: 0.25, y: 0, width: 18.5, height: 10,
      source: { x: -1, y: 0, width: 2, height: 2 },
    }, 1);
    expect(nodes).toHaveLength(1);
    const svg = serializeSvg(nodes, { viewBox: { x: 0, y: 0, width: 20, height: 10 }, width: 20, height: 10 });
    const decoded = new Image();
    decoded.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    await decoded.decode();
    const target = new OffscreenCanvas(20, 10).getContext('2d')!;
    target.drawImage(decoded, 0, 0);
    const alpha = (x: number) => target.getImageData(x, 5, 1, 1).data[3];
    expect(alpha(4)).toBe(128);
    expect(alpha(9)).toBe(alpha(4));
    expect(alpha(14)).toBe(alpha(4));
  } finally {
    bitmap.close();
  }
});
