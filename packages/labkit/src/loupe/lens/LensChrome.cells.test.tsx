import { render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, it } from 'vitest';
import type { LensSource } from '../sources/lensSource';
import { LensChrome } from './LensChrome';
import { LensSlot } from './LensSlot';
import { createLensCells, LensCellsContext } from './lensCells';
import { LENS_DEFAULTS, type LensIds, type LensSettings } from './lensTypes';

// The chrome as an overlay mounts it: beside the slot, reading what the slot's cells report.

const IDS = { lensId: 'a', body: 'a:body', reticle: 'a:reticle', leader: 'a:leader' } as LensIds;

const pixels: LensSource<string> = {
  kind: 'pixels',
  produces: 'pixels',
  label: (r) => `Pixels ${r.dpr}×${r.conditions ? ` ${r.conditions}` : ''}`,
  status: () => true,
  subscribe: () => () => {},
  attach: () => ({ update() {}, detach() {} }),
  capture: () => new Promise(() => {}),
};

function Lens({
  patch,
  source = pixels,
}: {
  patch: Partial<LensSettings<string>>;
  source?: LensSource<string>;
}) {
  const [cells] = useState(createLensCells);
  const props = {
    lens: IDS,
    settings: { ...LENS_DEFAULTS, source: 'pixels' as const, ...patch },
    sources: { pixels: source },
    reticle: { x: 10, y: 20 },
    size: { width: 160, height: 160 },
    slotScale: { x: 1, y: 1 },
    describe: String,
  };
  return (
    <LensCellsContext.Provider value={cells}>
      <LensSlot {...props} />
      <div data-testid="chrome">
        <LensChrome {...props} />
      </div>
    </LensCellsContext.Provider>
  );
}

const label = () =>
  screen.getByTestId('chrome').querySelector('.lk-lens-chrome__label')?.textContent;

it('names the cells in the order they lie, once the host reorders their DPRs', () => {
  const { rerender } = render(<Lens patch={{ dprs: [1, 2] }} />);
  expect(label()).toBe('Pixels 1× · Pixels 2×');
  rerender(<Lens patch={{ dprs: [2, 1] }} />);
  expect(label()).toBe('Pixels 2× · Pixels 1×');
});

it('names both sides of Difference where their labels differ, and a shared one once', () => {
  const patch = { dprs: [2], compare: 'dark', view: 'difference' } as const;
  const { rerender } = render(<Lens patch={patch} />);
  expect(label()).toBe('Pixels 2× · Pixels 2× dark');
  rerender(<Lens patch={patch} source={{ ...pixels, label: () => 'Pixels' }} />);
  expect(label()).toBe('Pixels');
});
