import { act, fireEvent, renderHook } from '@testing-library/react';
import { isApplePlatform } from '@weasel-js/gestures';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { LabContribution } from '../chrome';
import { icon } from '../icons.gen';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from './Lab';
import { useOwnsPageKeys } from './labKeyOwner';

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

describe('useOwnsPageKeys', () => {
  /** A lab root: a div holding a focusable button and a plain span, appended to `parent`. */
  function labIn(parent: Node) {
    const root = document.createElement('div');
    const button = document.createElement('button');
    const span = document.createElement('span');
    root.append(button, span);
    parent.appendChild(root);
    return { root, button, span };
  }
  const owns = (root: Element) => renderHook(() => useOwnsPageKeys(root));
  const press = (el: Element) =>
    act(() => {
      el.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
    });

  afterEach(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    document.body.replaceChildren();
  });

  it('gives the key back to the remaining lab when the last-pressed one goes, focus on the body', () => {
    const a = labIn(document.body);
    const b = labIn(document.body);
    const ownsA = owns(a.root);
    const ownsB = owns(b.root);
    press(a.span);
    expect([ownsA.result.current, ownsB.result.current]).toEqual([true, false]);
    act(() => {
      ownsA.unmount();
      a.root.remove();
    });
    expect(ownsB.result.current).toBe(true);
  });

  it('tells two labs in one shadow root apart, by focus and by press', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const a = labIn(shadow);
    const b = labIn(shadow);
    const ownsA = owns(a.root);
    const ownsB = owns(b.root);
    act(() => a.button.focus());
    expect([ownsA.result.current, ownsB.result.current]).toEqual([true, false]);
    act(() => b.button.focus());
    expect([ownsA.result.current, ownsB.result.current]).toEqual([false, true]);
    act(() => b.button.blur());
    press(a.span);
    expect([ownsA.result.current, ownsB.result.current]).toEqual([true, false]);
  });

  it('gives a key to a lab in a shadow root inside another lab, not to the outer one', () => {
    const outer = labIn(document.body);
    const host = document.createElement('div');
    outer.root.append(host);
    const inner = labIn(host.attachShadow({ mode: 'open' }));
    const ownsOuter = owns(outer.root);
    const ownsInner = owns(inner.root);
    act(() => inner.button.focus());
    expect([ownsOuter.result.current, ownsInner.result.current]).toEqual([false, true]);
    act(() => outer.button.focus());
    expect([ownsOuter.result.current, ownsInner.result.current]).toEqual([true, false]);
  });

  it('keeps the key with a lab whose pressed element was removed', () => {
    const a = labIn(document.body);
    const b = labIn(document.body);
    const ownsA = owns(a.root);
    const ownsB = owns(b.root);
    press(a.span);
    act(() => {
      a.span.remove();
      // Anything that has the owner read again.
      document.dispatchEvent(new Event('focusin'));
    });
    expect([ownsA.result.current, ownsB.result.current]).toEqual([true, false]);
  });
});
