import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { trialPictures, useTrialPicture } from './trialPictures';

it("releases a trial's picture once the trial unmounts", () => {
  const p = trialPictures();
  const { result, unmount } = renderHook(() => useTrialPicture(p, 't1'));
  // The targets callback asks for the same element the trial renders into.
  expect(p.pictureFor('t1')).toBe(result.current);
  expect(p.pictures.size).toBe(1);
  unmount();
  expect(p.pictures.size).toBe(0);
});

it('drops a picture no mounted trial holds: an abandoned render, or a lookup after its trial closed', () => {
  const p = trialPictures();
  const first = renderHook(() => useTrialPicture(p, 't1'));
  first.unmount();
  // A retained annotations API asks for the closed trial, and a render React never commits asks for another.
  p.pictureFor('t1');
  p.pictureFor('abandoned');
  expect(p.pictures.size).toBe(2);
  const { result } = renderHook(() => useTrialPicture(p, 't2'));
  expect([...p.pictures.keys()]).toEqual(['t2']);
  expect(p.pictureFor('t2')).toBe(result.current);
});
