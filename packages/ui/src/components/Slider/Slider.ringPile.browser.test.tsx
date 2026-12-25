import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Along } from '@weasel-js/ui/components/Along';
import { Slider } from '@weasel-js/ui/components/Slider';

afterEach(cleanup);

const frame = () => new Promise((r) => requestAnimationFrame(r));
const mid = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
const opts = (x: number, y: number, button = 0) => ({ bubbles: true, cancelable: true, pointerId: 1, button, buttons: button === 0 ? 1 : 2, clientX: x, clientY: y, isPrimary: true });

/** A ring with thumbs at `values`, one of them at 5 to say which way along the band the values run from the seam. */
async function ring(direction: 'cw' | 'ccw', values: number[]) {
  const onRemoveThumb = vi.fn((_index: number) => false);
  const { container } = render(
    <div style={{ position: 'relative', width: 240, height: 240, margin: 40 }}>
      <Along arc={{ start: 0, end: 360, direction, inset: 16 }}>
        <Slider min={0} max={100} step={1} thumbFit="overhang" thumbs={values.map((value) => ({ value }))} onInput={() => {}} onRemoveThumb={onRemoveThumb} />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await frame();
  await frame();
  const thumbs = [...container.querySelectorAll<HTMLElement>('[role="slider"]')];
  const at = (v: number) => thumbs.find((t) => t.getAttribute('aria-valuenow') === String(v))!;
  const seam = mid(at(0));
  const ahead = mid(at(5));
  const len = Math.hypot(ahead.x - seam.x, ahead.y - seam.y);
  /** The point `px` along the band from the seam: toward the values past 0 for positive `px`, toward 100 for negative. */
  const along = (px: number) => ({ x: seam.x + ((ahead.x - seam.x) / len) * px, y: seam.y + ((ahead.y - seam.y) / len) * px });
  /** The value of the thumb a press at `px` focuses. */
  const press = (px: number) => {
    const p = along(px);
    document.elementFromPoint(p.x, p.y)!.dispatchEvent(new PointerEvent('pointerdown', opts(p.x, p.y)));
    document.dispatchEvent(new PointerEvent('pointerup', opts(p.x, p.y)));
    return Number((document.activeElement as HTMLElement).getAttribute('aria-valuenow'));
  };
  /** The value of the thumb a right-click at `px` asks to remove. */
  const rightClick = (px: number) => {
    const p = along(px);
    onRemoveThumb.mockClear();
    document.elementFromPoint(p.x, p.y)!.dispatchEvent(new MouseEvent('contextmenu', opts(p.x, p.y, 2)));
    return Number(thumbs[onRemoveThumb.mock.calls[0]![0]]!.getAttribute('aria-valuenow'));
  };
  return { press, rightClick };
}

test.each([
  ['cw', [0, 100, 5]], ['cw', [100, 0, 5]], ['ccw', [0, 100, 5]], ['ccw', [100, 0, 5]],
] as const)('a %s ring shares the seam between thumbs at its two ends, each on the side it moves toward (%j)', async (direction, values) => {
  const { press, rightClick } = await ring(direction, [...values]);
  expect(press(4)).toBe(0);
  expect(press(-4)).toBe(100);
  expect(rightClick(4)).toBe(0);
  expect(rightClick(-4)).toBe(100);
});
