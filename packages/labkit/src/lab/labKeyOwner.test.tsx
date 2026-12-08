import { act, fireEvent } from '@testing-library/react';
import { isApplePlatform } from '@weasel-js/gestures';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { LabContribution } from '../chrome';
import { icon } from '../icons.gen';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from './Lab';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

const Staged = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Staged',
  initialState: () => ({}),
  render: () => null,
});

const MOD = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };

const keyed = (onActivate: () => void): LabContribution[] => [
  {
    id: 'x-key',
    region: 'header',
    item: {
      icon: icon('ui:add'),
      label: 'Key',
      onActivate,
      keys: { kind: 'key', key: 'j', mods: { mod: true } },
    },
  },
];

describe('two labs on one page', () => {
  it('send a key to the lab last pressed in, not the first mounted', async () => {
    const first = vi.fn();
    const second = vi.fn();
    const { container } = await renderSettled(
      <>
        <Lab instruments={[Staged]} labChrome={keyed(first)} />
        <Lab instruments={[Staged]} labChrome={keyed(second)} />
      </>,
      { wrapper: withIcons },
    );
    const bodies = container.querySelectorAll<HTMLElement>('.lk-lab__body');
    const press = async (el: HTMLElement) => {
      await act(async () => {
        fireEvent.pointerDown(el, { button: 0, pointerId: 1 });
        fireEvent.pointerUp(el, { button: 0, pointerId: 1 });
      });
    };
    const type = async () => {
      await act(async () => {
        fireEvent.keyDown(document.body, { key: 'j', ...MOD });
      });
    };
    await press(bodies[1] as HTMLElement);
    await type();
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([0, 1]);
    await press(bodies[0] as HTMLElement);
    await type();
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([1, 1]);
  });
});
