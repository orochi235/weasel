import { registerPaintDrawKind } from '@weasel-js/renderer';
import { expect, it, onTestFinished, vi } from 'vitest';
import { lateContentGeneration, subscribeLateContent } from './lateContent';

it('hears a paint kind\'s draw half overridden, and the override dropped', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  onTestFinished(() => { vi.restoreAllMocks(); });
  onTestFinished(registerPaintDrawKind({ id: 'late-kind', bind: () => null }));
  const redraw = vi.fn();
  onTestFinished(subscribeLateContent(redraw));
  const kept = lateContentGeneration();
  const off = registerPaintDrawKind({ id: 'late-kind', bind: () => null });
  expect(redraw).toHaveBeenCalledTimes(1);
  off();
  expect(redraw).toHaveBeenCalledTimes(2);
  expect(lateContentGeneration()).toBe(kept + 2);
});
