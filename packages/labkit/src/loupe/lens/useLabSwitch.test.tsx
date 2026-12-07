import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createLabLoupeSwitch } from '../../trial/loupeSwitch';
import type { LensSource, LensSources } from '../sources/lensSource';
import { MAX_LENSES } from './lensActionDefs';
import { createLensApi } from './lensApi';
import { createLensScene, lensesOf } from './lensScene';
import { useLabSwitch } from './useLabSwitch';

function setup() {
  const scene = createLensScene<null>();
  const api = createLensApi(scene, {
    body: { current: document.createElement('div') },
    pointer: { current: null },
    focus: { current: null },
    sources: { current: {} },
  });
  const lab = createLabLoupeSwitch();
  const hook = renderHook(() => useLabSwitch(lab, api, {}));
  return { scene, api, lab, ...hook };
}

describe('useLabSwitch', () => {
  it('mounts on the lab’s switch, and latches a lens as it turns on and off', () => {
    const { scene, api, lab } = setup();
    expect(lab.mounted()).toBe(true);
    lab.setOn(true);
    expect(api.latched()).not.toBeNull();
    lab.setOn(false);
    expect(lensesOf(scene)).toHaveLength(0);
  });

  it('turns the switch off again when no lens can open', () => {
    const { api, lab } = setup();
    for (let i = 0; i < MAX_LENSES; i++) api.add();
    lab.setOn(true);
    expect(api.latched()).toBeNull();
    expect(lab.on()).toBe(false);
  });

  it('writes nothing into the lens history when it unmounts with a lens latched', () => {
    const { scene, lab, unmount } = setup();
    lab.setOn(true);
    const steps = scene.history.undoDepth();
    unmount();
    expect(scene.history.undoDepth()).toBe(steps);
    expect(lensesOf(scene)).toHaveLength(1);
    expect(lab.mounted()).toBe(false);
  });
});

describe('useLabSwitch handed new sources', () => {
  it('keeps the switch on and its lens open, and samples through the new sources', () => {
    const scene = createLensScene<null>();
    const api = createLensApi(scene, {
      body: { current: document.createElement('div') },
      pointer: { current: null },
      focus: { current: null },
      sources: { current: {} },
    });
    const lab = createLabLoupeSwitch();
    const { rerender } = renderHook(({ sources }) => useLabSwitch(lab, api, sources), {
      initialProps: { sources: {} as LensSources<null> },
    });
    lab.setOn(true);
    const lensId = api.latched();
    const live = { sample: () => '#123456' } as unknown as LensSource<null>;
    rerender({ sources: { live } });
    expect(lab.on()).toBe(true);
    expect(api.latched()).toBe(lensId);
    expect(lensesOf(scene)).toHaveLength(1);
    expect(lab.sample({ x: 0, y: 0 })).toBe('#123456');
  });
});
