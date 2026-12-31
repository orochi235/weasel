import { act, renderHook } from '@testing-library/react';
import type { Action, ActionsRegistry } from '@weasel-js/routing';
import { afterEach, describe, expect, it } from 'vitest';
import { TRIAL_ATTR } from '../lab/owningTrial';
import type { TransportControl } from './transportControl';
import { useTransportKeyActions } from './useTransportKeys';

const registered = new Map<string, Action>();
const registry = {
  register: (a: Action) => {
    registered.set(a.id, a);
    return () => registered.delete(a.id);
  },
} as unknown as ActionsRegistry;

function trial(id: string | null): HTMLElement {
  const box = document.createElement('div');
  if (id !== null) box.setAttribute(TRIAL_ATTR, id);
  const anchor = document.createElement('div');
  const body = document.createElement('div');
  body.tabIndex = -1;
  box.append(anchor, body);
  document.body.append(box);
  return box;
}

const control = (toggled: string[], name: string): TransportControl =>
  ({
    toggle: () => toggled.push(name),
    scrubs: true,
    speedStep: () => undefined,
  }) as unknown as TransportControl;

const enabledOf = (id: string) => (registered.get(id)?.enabled as (() => unknown) | undefined)?.();

const toggle = () => {
  const a = registered.get('lab.transport.toggle');
  return {
    enabled: () => (a?.enabled as (() => unknown) | undefined)?.(),
    run: (params?: { repeat?: boolean }) =>
      (a?.invoker as { run: (deps: unknown, p?: unknown) => void } | undefined)?.run({}, params),
  };
};

afterEach(() => {
  document.body.replaceChildren();
  registered.clear();
});

describe('useTransportKeyActions', () => {
  it('gives a key from inside a trial to that trial’s transport ahead of one outside every trial', () => {
    const toggled: string[] = [];
    const { result } = renderHook(() => useTransportKeyActions(registry, 'a', null));
    const lab = trial(null);
    const a = trial('a');
    act(() => {
      result.current.claim({
        anchor: () => lab.firstElementChild,
        control: () => control(toggled, 'lab'),
      });
      result.current.claim({
        anchor: () => a.firstElementChild,
        control: () => control(toggled, 'a'),
      });
    });
    (a.lastElementChild as HTMLElement).focus();
    toggle().run();
    expect(toggled).toEqual(['a']);
  });

  it('answers from outside every trial only with a transport outside every trial when no trial is focused', () => {
    const toggled: string[] = [];
    const { result } = renderHook(() => useTransportKeyActions(registry, null, null));
    const a = trial('a');
    const b = trial('b');
    act(() => {
      result.current.claim({
        anchor: () => a.firstElementChild,
        control: () => control(toggled, 'a'),
      });
      result.current.claim({
        anchor: () => b.firstElementChild,
        control: () => control(toggled, 'b'),
      });
    });
    expect(toggle().enabled()).not.toBe(true);
    const lab = trial(null);
    act(() => {
      result.current.claim({
        anchor: () => lab.firstElementChild,
        control: () => control(toggled, 'lab'),
      });
    });
    toggle().run();
    expect(toggled).toEqual(['lab']);
  });

  it('leaves `<` and `>` to other bindings where no slower or faster speed is offered', () => {
    const { result } = renderHook(() => useTransportKeyActions(registry, null, null));
    const lab = trial(null);
    act(() => {
      result.current.claim({
        anchor: () => lab.firstElementChild,
        control: () => control([], 'lab'),
      });
    });
    expect(enabledOf('lab.transport.faster')).not.toBe(true);
    expect(enabledOf('lab.transport.slower')).not.toBe(true);
  });

  it('toggles once for a held Space, ignoring its autorepeat', () => {
    const toggled: string[] = [];
    const { result } = renderHook(() => useTransportKeyActions(registry, null, null));
    const lab = trial(null);
    act(() => {
      result.current.claim({
        anchor: () => lab.firstElementChild,
        control: () => control(toggled, 'lab'),
      });
    });
    toggle().run();
    toggle().run({ repeat: true });
    toggle().run({ repeat: true });
    expect(toggled).toEqual(['lab']);
  });

  /** A second document with a transport's anchor and a focused slider in it. */
  function popout() {
    const other = document.implementation.createHTMLDocument('popout');
    other.hasFocus = () => true;
    const anchor = other.createElement('div');
    const slider = other.createElement('div');
    slider.setAttribute('role', 'slider');
    other.body.append(anchor, slider);
    // A document with no window of its own takes no focus in jsdom.
    Object.defineProperty(other, 'activeElement', { get: () => slider });
    return { other, anchor };
  }

  it("reads focus from the document of the lab's root", () => {
    const { other, anchor } = popout();
    const { result } = renderHook(() => useTransportKeyActions(registry, null, other.body));
    act(() => {
      result.current.claim({ anchor: () => anchor, control: () => control([], 'popout') });
    });
    expect(enabledOf('lab.transport.toggle')).toBe(true);
    expect(enabledOf('lab.transport.forward')).not.toBe(true);
  });

  it("ignores focus kept in another window a transport sits in, as an undocked panel's", () => {
    const { anchor } = popout();
    const { result } = renderHook(() => useTransportKeyActions(registry, null, document.body));
    act(() => {
      result.current.claim({ anchor: () => anchor, control: () => control([], 'popout') });
    });
    expect(enabledOf('lab.transport.forward')).toBe(true);
  });

  it('gives a key from inside a shadow root to the trial around its host', () => {
    const toggled: string[] = [];
    const { result } = renderHook(() => useTransportKeyActions(registry, 'a', null));
    const [a, b] = [trial('a'), trial('b')];
    act(() => {
      for (const [name, box] of [['a', a] as const, ['b', b] as const])
        result.current.claim({
          anchor: () => box.firstElementChild,
          control: () => control(toggled, name),
        });
    });
    const inner = document.createElement('div');
    inner.tabIndex = -1;
    b.lastElementChild?.attachShadow({ mode: 'open' }).append(inner);
    inner.focus();
    toggle().run();
    expect(toggled).toEqual(['b']);
  });

  it('leaves an arrow to a slider whose shadow root holds focus', () => {
    const { result } = renderHook(() => useTransportKeyActions(registry, null, null));
    const lab = trial(null);
    act(() => {
      result.current.claim({
        anchor: () => lab.firstElementChild,
        control: () => control([], 'lab'),
      });
    });
    const host = lab.lastElementChild as HTMLElement;
    host.setAttribute('role', 'slider');
    const thumb = document.createElement('div');
    thumb.tabIndex = 0;
    host.attachShadow({ mode: 'open' }).append(thumb);
    thumb.focus();
    expect(enabledOf('lab.transport.forward')).not.toBe(true);
  });

  it('leaves an arrow to a slider focused inside a shadow root', () => {
    const { result } = renderHook(() => useTransportKeyActions(registry, null, null));
    const lab = trial(null);
    act(() => {
      result.current.claim({
        anchor: () => lab.firstElementChild,
        control: () => ({ ...control([], 'lab'), seek: () => {} }) as TransportControl,
      });
    });
    expect(enabledOf('lab.transport.forward')).toBe(true);
    const host = document.createElement('div');
    lab.append(host);
    const slider = document.createElement('div');
    slider.setAttribute('role', 'slider');
    slider.tabIndex = 0;
    host.attachShadow({ mode: 'open' }).append(slider);
    slider.focus();
    expect(enabledOf('lab.transport.forward')).not.toBe(true);
  });
});
