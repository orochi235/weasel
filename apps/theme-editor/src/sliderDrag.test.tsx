import './labTestSetup';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import type { ThemeDefinition } from '@weasel-js/theme';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { useMemo, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaletteLab } from './PaletteLab';
import { RampsLayer } from './layers/RampsLayer';
import { ScalesLayer, type ScalesLayerProps } from './layers/ScalesLayer';
import { deriveDraft } from './theme/draft';
import { lookupOf, spaced, weasel } from './theme/fixtures';
import { useLabHistory, type LabHistory } from './useLabHistory';

vi.setConfig({ testTimeout: 20_000 });

interface Surface {
  readonly slider: string;
  /** Mounts it, and hands back its undo and redo, each saying whether there was a step to take. */
  readonly mount: () => { undo: () => boolean; redo: () => boolean };
}

/** A layer of the workbench over the editor's own history, wired as the workbench wires it. */
function mountLayer(start: ThemeDefinition, draw: (props: ScalesLayerProps) => ReactNode) {
  const out: { current: LabHistory<ThemeDefinition> | null } = { current: null };
  function Host() {
    const history = useLabHistory(start);
    out.current = history;
    const lookup = useMemo(() => lookupOf(history.state), [history.state]);
    const derived = useMemo(() => deriveDraft(history.state, lookup, {}), [history.state, lookup]);
    return draw({ draft: history.state, derived, lookup, highlight: [], onChange: history.update, onInput: history.input, onCancelInput: history.cancelInput });
  }
  renderWithIcons(<Host />);
  const step = (way: 'undo' | 'redo') => () => {
    const can = way === 'undo' ? out.current!.canUndo : out.current!.canRedo;
    act(() => out.current![way]());
    return can;
  };
  return { undo: step('undo'), redo: step('redo') };
}

const SURFACES: Readonly<Record<string, Surface>> = {
  'a scale parameter': { slider: 'Base', mount: () => mountLayer(spaced, (props) => <ScalesLayer {...props} />) },
  "a categorical ramp's gate": {
    slider: 'Min contrast',
    mount: () => {
      const steps = mountLayer(weasel, (props) => <RampsLayer {...props} focused={null} onFocus={() => {}} />);
      fireEvent.click(within(screen.getByRole('region', { name: 'swatch ramp' })).getByRole('button', { name: 'Edit gates' }));
      return steps;
    },
  },
  'a palette lab gate': {
    slider: 'Min contrast',
    mount: () => {
      renderWithIcons(<PaletteLab />);
      const step = (name: string) => () => {
        const button = within(screen.getByRole('toolbar', { name: 'Lab actions' })).getByRole<HTMLButtonElement>('button', { name });
        const can = !button.disabled && button.getAttribute('aria-disabled') !== 'true';
        fireEvent.click(button);
        return can;
      };
      return { undo: step('Undo'), redo: step('Redo') };
    },
  },
};

describe.each(Object.entries(SURFACES))('dragging the slider of %s', (_name, { slider, mount }) => {
  let clock = 1_000_000;
  beforeEach(() => {
    const items = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, v: string) => void items.set(k, v),
      removeItem: (k: string) => void items.delete(k),
    });
    vi.spyOn(Date, 'now').mockImplementation(() => clock);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const track = () => screen.getByRole<HTMLInputElement>('slider', { name: slider });
  /** Presses the track and drags through `values`, resting on each past the history's 500 ms window. */
  const drag = (...values: string[]) => {
    fireEvent.pointerDown(track(), { pointerId: 1, button: 0, buttons: 1 });
    for (const value of values) {
      clock += 600;
      fireEvent.input(track(), { target: { value } });
      expect(track()).toHaveValue(value);
    }
  };
  const release = () => {
    fireEvent.change(track());
    fireEvent.pointerUp(track(), { pointerId: 1, button: 0 });
    clock += 600;
  };

  it('is one undo step, however long it rests on the way', () => {
    const { undo } = mount();
    const start = track().value;
    drag('5', '6', '7');
    release();
    expect(track()).toHaveValue('7');
    expect(undo()).toBe(true);
    expect(track()).toHaveValue(start);
    expect(undo()).toBe(false);
  });

  it('takes no step when Escape cancels it, and leaves an undone edit to redo', () => {
    const { undo, redo } = mount();
    const start = track().value;
    drag('6');
    release();
    undo();
    drag('5', '7');
    fireEvent.keyDown(track(), { key: 'Escape' });
    expect(track()).toHaveValue(start);
    release();
    expect(track()).toHaveValue(start);
    expect(redo()).toBe(true);
    expect(track()).toHaveValue('6');
    expect(undo()).toBe(true);
    expect(undo()).toBe(false);
  });
});
