import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Slider } from '@weasel-js/ui/components/Slider';

// Each of these is about where a part lands on screen, so each asks real layout. The page keeps the browser's
// content-box sizing, as a consumer's may.

afterEach(cleanup);

const thumbsIn = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('[role="slider"]')].map((el) => el.getBoundingClientRect());
const center = (r: DOMRect) => r.left + r.width / 2;

test('a press on the right half of an idle thumb lands on the thumb, not the region after it', () => {
  const { container } = render(
    <div style={{ width: 300 }}>
      <Slider min={0} max={100} constraint="ordered" regionDrag thumbs={[{ value: 25 }, { value: 75 }]} renderRegion={() => null} onInput={() => {}} />
    </div>,
  );
  const thumb = container.querySelector<HTMLElement>('[role="slider"]')!;
  const r = thumb.getBoundingClientRect();
  const hit = document.elementFromPoint(r.right - 2, r.top + r.height / 2);
  expect(hit === thumb || thumb.contains(hit)).toBe(true);
});
