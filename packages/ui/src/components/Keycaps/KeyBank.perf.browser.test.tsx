import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ScaleStage } from '@weasel-js/ui/testing/geometry';
import { KeyboardLayouts } from './KeyboardLayout.stories';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Six copies of the story is the 1560 keys the workshop's Keyboard layouts
 *  page renders. */
const COPIES = 6;
/** A bank's passes: one as its keys join, one when the web font arrives, and
 *  room for a resize. A pass lays the page out once however many keys it reads. */
const PASSES_PER_BANK = 4;
/** A key's measurements: one when it joins, and one when the web font arrives, however little it moves the key. */
const MEASURES_PER_KEY = 2;

// Counted, not timed: a millisecond budget failed whenever another job shared the node, and the
// cost it stood for, layout work growing with the keys, is the passes and reads counted here.
it('fits a workshop page of banked keys in a few passes, forcing no layout per spelling', async () => {
  const rects = vi.spyOn(Element.prototype, 'getBoundingClientRect');
  const styles = vi.spyOn(window, 'getComputedStyle');
  const flush = ScaleStage.prototype.flush;
  const passes = new Map<ScaleStage, number>();
  // Only the reads a pass makes count, against the members it measures: whatever else in the tab reads styles
  // (a resize of the page, another file's leftovers) is not the fitter's cost.
  let measured = 0;
  let fitterReads = 0;
  vi.spyOn(ScaleStage.prototype, 'flush').mockImplementation(function (this: ScaleStage) {
    const read = styles.mock.calls.length;
    const waiting = (this as unknown as { dirty: Set<string> }).dirty.size;
    flush.call(this);
    const reads = styles.mock.calls.length - read;
    if (reads > 0) passes.set(this, (passes.get(this) ?? 0) + 1);
    measured += waiting;
    fitterReads += reads;
  });

  const { container } = renderWithIcons(
    <>
      {Array.from({ length: COPIES }, (_, i) => (
        <div key={i}>{KeyboardLayouts.render!({ legend: 'auto', font: 'oswald', wrap: true } as never, {} as never)}</div>
      ))}
    </>,
  );
  await wait(0);
  await document.fonts.ready;
  await wait(0);
  expect(document.fonts.check("300 13px 'Oswald'")).toBe(true);
  await wait(300);

  const keys = container.querySelectorAll('kbd').length;
  expect(keys).toBeGreaterThan(1500);
  expect(passes.size).toBeGreaterThan(0);
  expect(Math.max(...passes.values())).toBeLessThanOrEqual(PASSES_PER_BANK);
  expect(rects).not.toHaveBeenCalled();
  // One read per measurement, however many spellings the key fits.
  expect(fitterReads).toBeLessThanOrEqual(measured);
  expect(measured / keys).toBeLessThanOrEqual(MEASURES_PER_KEY);
});
