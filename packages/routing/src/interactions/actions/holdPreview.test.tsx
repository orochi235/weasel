/** `holdPreview`: an action held on a key, from a keymap — the press shows its preview, the release runs it, and a
 *  cancel takes the preview down without running it. */
import { describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { useEffect, useRef } from 'react';
import { held, key } from '@weasel-js/gestures';
import { ActionsProvider, useActionsRegistry } from './ActionsProvider';
import { ActiveToolContextProvider } from './activeToolContext';
import { DepRegistryProvider, useDepRegistry } from './depRegistry';
import { ActionDisabledReason, type Action } from './action';
import { createDispatcher } from '../dispatcher/dispatcher';
import { useGestureDispatcher } from '../dispatcher/useGestureDispatcher';
import { createKeymapContribution } from '../../keymaps/createKeymapContribution';
import type { KeymapStack } from '../../keymaps/keymapStack';
import { holdingLive, holdPreview, holdPreviewId } from './holdPreview';
import type { ActionsRegistry } from './registry';

function rig(opts: { enabled?: Action['enabled']; throws?: boolean; params?: () => Record<string, unknown> } = {}) {
  const dispatcher = createDispatcher();
  const shown = vi.fn();
  const hidden = vi.fn();
  const run = vi.fn();
  const unite: Action = {
    id: 'unite',
    label: 'Unite',
    requires: ['keymaps'],
    ...(opts.enabled ? { enabled: opts.enabled } : {}),
    preview: (deps, params) => {
      shown(params, deps);
      if (opts.throws) throw new Error('preview failed');
      return hidden;
    },
    invoker: { timing: 'immediate', run: (deps, params) => run(params, deps) },
  };
  // What core's dispatch.cancelAll is: Escape, live only while a gesture is in flight.
  const cancel: Action = {
    id: 'dispatch.cancelAll',
    label: 'Cancel gesture',
    defaultBinding: [{ spec: { kind: 'key', key: 'Escape', phase: [{ channel: '*', phase: 'engaged' }] }, opts: { id: 'dispatch.cancelAll.key' } }],
    invoker: { timing: 'immediate', run: () => dispatcher.cancelAll('cancel') },
  };
  const entries = createKeymapContribution({
    id: 'paths',
    label: 'Paths',
    leader: key('p'),
    bindings: [{ spec: held('u'), actionId: holdPreviewId('unite'), opts: { params: opts.params ?? { op: 'union' } } }],
    actions: [unite, holdPreview(unite), cancel],
  });
  let keymaps: () => KeymapStack | null | undefined = () => undefined;
  let actions: ActionsRegistry | null = null;
  function Probe() {
    const registry = useActionsRegistry()!;
    actions = registry;
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    useEffect(() => {
      const releases = entries.flatMap((e) => e.actions ?? []).map((a) => registry.register(a));
      return () => { for (const r of releases) r(); };
    });
    const deps = useDepRegistry();
    keymaps = () => deps.get('keymaps');
    useGestureDispatcher({ canvasRef, actions: registry, dispatcher, entriesById: new Map(entries.map((e) => [e.id, e])) });
    return <canvas ref={canvasRef} />;
  }
  render(
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>
          <Probe />
        </ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>,
  );
  const send = (type: 'keydown' | 'keyup', k: string) => {
    act(() => { window.dispatchEvent(new KeyboardEvent(type, { key: k, code: `Key${k.toUpperCase()}` })); });
  };
  const tap = (k: string) => { send('keydown', k); send('keyup', k); };
  const open = () => keymaps()?.innermost()?.id ?? null;
  return { shown, hidden, run, send, tap, dispatcher, open, registry: actions! };
}

const mods = { alt: false, ctrl: false, meta: false, shift: false };

describe('holdPreview', () => {
  it('shows the preview while the key is held, and runs the action on release', () => {
    const r = rig();
    r.tap('p');
    r.send('keydown', 'u');
    expect(r.shown).toHaveBeenCalledWith({ viewId: null, mods, op: 'union' }, expect.anything());
    expect(r.run).not.toHaveBeenCalled();
    r.send('keydown', 'u');
    expect(r.shown).toHaveBeenCalledTimes(1);
    r.send('keyup', 'u');
    expect(r.hidden).toHaveBeenCalledTimes(1);
    // The release's own ctx carries no deps.
    expect(r.run).toHaveBeenCalledWith(
      { viewId: null, mods, op: 'union' },
      expect.objectContaining({ keymaps: expect.anything() }),
    );
  });

  it("runs with a thunked binding param's value at the release", () => {
    let op = 'union';
    const r = rig({ params: () => ({ op }) });
    r.tap('p');
    r.send('keydown', 'u');
    expect(r.shown).toHaveBeenCalledWith({ viewId: null, mods, op: 'union' }, expect.anything());
    op = 'intersect';
    r.send('keyup', 'u');
    expect(r.run).toHaveBeenCalledWith({ viewId: null, mods, op: 'intersect' }, expect.anything());
  });

  it('takes the preview down and runs nothing when the hold is canceled', () => {
    const r = rig();
    r.tap('p');
    r.send('keydown', 'u');
    act(() => { r.dispatcher.cancelAll('cancel'); });
    expect(r.hidden).toHaveBeenCalledTimes(1);
    r.send('keyup', 'u');
    expect(r.run).not.toHaveBeenCalled();
  });

  it('cancels the hold on Escape in a keymap its leader holds open, and leaves the keymap open', () => {
    const r = rig();
    r.send('keydown', 'p');
    r.send('keydown', 'u');
    expect(r.shown).toHaveBeenCalledTimes(1);
    expect(r.open()).toBe('paths');
    r.tap('Escape');
    expect(r.hidden).toHaveBeenCalledTimes(1);
    expect(r.open()).toBe('paths');
    r.send('keyup', 'u');
    expect(r.run).not.toHaveBeenCalled();
    r.tap('Escape');
    expect(r.open()).toBeNull();
  });

  it('takes the preview down and runs nothing when the action refuses by the release', () => {
    let open = true;
    const r = rig({ enabled: () => (open ? true : ActionDisabledReason.SelectionRequired) });
    r.tap('p');
    r.send('keydown', 'u');
    expect(r.shown).toHaveBeenCalledTimes(1);
    open = false;
    r.send('keyup', 'u');
    expect(r.hidden).toHaveBeenCalledTimes(1);
    expect(r.run).not.toHaveBeenCalled();
  });

  it('is disabled where the action is, so the key does nothing', () => {
    const r = rig({ enabled: () => ActionDisabledReason.SelectionRequired });
    r.tap('p');
    r.send('keydown', 'u');
    r.send('keyup', 'u');
    expect(r.shown).not.toHaveBeenCalled();
    expect(r.run).not.toHaveBeenCalled();
  });

  it('still holds and runs on release when the preview throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = rig({ throws: true });
    r.tap('p');
    r.send('keydown', 'u');
    expect(r.shown).toHaveBeenCalledTimes(1);
    r.send('keyup', 'u');
    expect(r.run).toHaveBeenCalledWith({ viewId: null, mods, op: 'union' }, expect.anything());
    expect(error).toHaveBeenCalledWith(expect.stringContaining('preview of "unite" threw'), expect.any(Error));
    error.mockRestore();
  });

  it('does nothing where the action it holds is muted', () => {
    const r = rig();
    act(() => { r.registry.mute('unite'); });
    r.tap('p');
    r.send('keydown', 'u');
    r.send('keyup', 'u');
    expect(r.shown).not.toHaveBeenCalled();
    expect(r.run).not.toHaveBeenCalled();
  });

  it('runs nothing when the action it holds is muted while the key is down', () => {
    const r = rig();
    r.tap('p');
    r.send('keydown', 'u');
    expect(r.shown).toHaveBeenCalledTimes(1);
    act(() => { r.registry.mute('unite'); });
    r.send('keyup', 'u');
    expect(r.run).not.toHaveBeenCalled();
  });

  it('runs the action registered over the held one while the key is down', () => {
    const r = rig();
    const replaced = vi.fn();
    r.tap('p');
    r.send('keydown', 'u');
    act(() => {
      r.registry.register({ id: 'unite', label: 'Unite', requires: ['keymaps'], invoker: { timing: 'immediate', run: replaced } });
    });
    r.send('keyup', 'u');
    expect(r.run).not.toHaveBeenCalled();
    expect(replaced).toHaveBeenCalledTimes(1);
  });

  it("previews and runs with the action's tunings, under the binding's params", () => {
    const r = rig();
    act(() => { r.registry.tune('unite', { params: { op: 'tuned', keep: true } }); });
    r.tap('p');
    r.send('keydown', 'u');
    expect(r.shown).toHaveBeenCalledWith({ viewId: null, mods, op: 'union', keep: true }, expect.anything());
    r.send('keyup', 'u');
    expect(r.run).toHaveBeenCalledWith({ viewId: null, mods, op: 'union', keep: true }, expect.anything());
  });

  it('runs the action registered over the one it was made from', () => {
    const r = rig();
    const replaced = vi.fn();
    act(() => {
      r.registry.register({ id: 'unite', label: 'Unite', requires: ['keymaps'], invoker: { timing: 'immediate', run: replaced } });
    });
    r.tap('p');
    r.send('keydown', 'u');
    r.send('keyup', 'u');
    expect(r.run).not.toHaveBeenCalled();
    expect(replaced).toHaveBeenCalledTimes(1);
  });
});

describe('a hold, on its own', () => {
  it('takes the label of the live action it follows', () => {
    const base: Action = { id: 'unite', label: 'Unite', invoker: { timing: 'immediate', run: () => {} } };
    const live = holdingLive(holdPreview(base), { ...base, label: 'Merge' });
    expect(live.label).toBe('Merge');
  });

  it('asks enabled in the view the key landed in, with no point', () => {
    const seen: unknown[] = [];
    const run = vi.fn();
    const action: Action = {
      id: 'zoom', label: 'Zoom',
      enabled: (_deps, at, _carried, _params, viewId) => {
        seen.push({ at, viewId });
        return viewId === 'detail' ? true : ActionDisabledReason.NotApplicable;
      },
      preview: () => () => {},
      invoker: { timing: 'immediate', run },
    };
    const hold = holdPreview(action);
    if (hold.invoker?.timing !== 'ongoing') throw new Error('timing');
    const ctx = { world: { x: 0, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps: {}, viewId: 'detail', key: { key: 'z', repeat: false } };
    hold.invoker.start(ctx, {}).onEnd?.(ctx, 'commit');
    expect(seen).toEqual([{ at: undefined, viewId: 'detail' }, { at: undefined, viewId: 'detail' }]);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledWith({}, expect.objectContaining({ viewId: 'detail' }));
  });
});
