import { describe, expect, it, vi } from 'vitest';
import { pref } from '@weasel-js/prefs-schema';
import type { CapabilityTag } from '@weasel-js/modes';
import { buildRuleCtx, type RuleCtx } from '../../eligibility';
import type { Action } from './action';
import { ActionsNode } from './ActionsProvider';
import { dynamicActionId } from './actionIds';
import { createDepRegistry } from './depNode';
import { ActionDisabledReason } from './action';
import { createDispatcher } from '../dispatcher/dispatcher';

function ctxAllowing(...caps: CapabilityTag[]): RuleCtx {
  return buildRuleCtx({
    focused: true, selection: [], multiActive: false,
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    action: { kind: null, id: null }, hover: null, mode: 'free-transform', allowedCapabilities: new Set(caps),
  });
}

function scope(ruleCtx: RuleCtx | undefined) {
  const deps = createDepRegistry();
  deps.register('ruleCtx', () => () => ruleCtx);
  const node = new ActionsNode(null, true, () => deps);
  const run = vi.fn();
  const edit: Action = {
    id: 'test.edit', label: 'Edit', eligible: { capability: 'scene.edit' }, invoker: { timing: 'immediate', run },
  };
  node.registry.register(edit);
  return { node, run };
}

describe("an action's eligible rule outside dispatch", () => {
  it('stops trigger in a mode that bars it', () => {
    const { node, run } = scope(ctxAllowing('selection.transform'));
    expect(node.registry.trigger('test.edit')).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });

  it('lets trigger run where the mode allows it, or no rule context answers', () => {
    for (const ctx of [ctxAllowing('scene.edit'), undefined]) {
      const { node, run } = scope(ctx);
      expect(node.registry.trigger('test.edit')).toBe(true);
      expect(run).toHaveBeenCalledTimes(1);
    }
  });

  it("disables a menu row for it, whose run does nothing", () => {
    const { node, run } = scope(ctxAllowing('selection.transform'));
    const host = node.menuHost();
    host.define({ id: 'm', menu: { name: '', children: { edit: pref.action('test.edit') } } });
    expect(host.open({ menu: 'm', client: { x: 0, y: 0 } })).toBe(true);
    const row = host.current()!.entries[0]!;
    expect(row).toMatchObject({ kind: 'item', disabled: true });
    if (row.kind === 'item') row.run();
    expect(run).not.toHaveBeenCalled();
  });

  function fading(ctx: RuleCtx, enabled: boolean) {
    const deps = createDepRegistry();
    deps.register('ruleCtx', () => () => ctx);
    const node = new ActionsNode(null, true, () => deps);
    node.registry.setDispatcher(createDispatcher({ getAction: (id) => node.registry.list().find((a) => a.id === id) }));
    const start = vi.fn(() => ({ onEnd: () => {} }));
    node.registry.register({
      id: 'test.fade', label: 'Fade', eligible: { capability: 'scene.edit' },
      enabled: () => (enabled ? true : ActionDisabledReason.SelectionRequired),
      invoker: { timing: 'ongoing', start },
    });
    return { node, start };
  }

  it('stops begin where the mode bars it, or its enabled refuses', () => {
    for (const { node, start } of [fading(ctxAllowing('selection.transform'), true), fading(ctxAllowing('scene.edit'), false)]) {
      expect(node.registry.begin('test.fade')).toBeNull();
      expect(start).not.toHaveBeenCalled();
    }
  });

  it('lets begin start where the mode allows it and its enabled does', () => {
    const { node, start } = fading(ctxAllowing('scene.edit'), true);
    expect(node.registry.begin('test.fade')).not.toBeNull();
    expect(start).toHaveBeenCalledTimes(1);
  });

  describe('in the view its params name', () => {
    const base = ctxAllowing('scene.edit');
    const setup = (timing: 'immediate' | 'ongoing') => {
      const deps = createDepRegistry();
      deps.register('ruleCtx', () => () => base);
      const node = new ActionsNode(null, true, () => deps);
      node.registry.setDispatcher(createDispatcher());
      node.registry.register({
        id: 'test.map', label: 'Map', eligible: { when: (ctx) => ctx.viewId === 'minimap' },
        preview: () => { shown(); return () => {}; },
        invoker: timing === 'immediate' ? { timing, run: () => {} } : { timing, start: () => ({ onEnd: () => {} }) },
      });
      return node;
    };
    const shown = vi.fn();
    const map = dynamicActionId('test.map');
    const minimap = { viewId: 'minimap' };

    it('is asked by trigger, preview and begin', () => {
      const now = setup('immediate').registry;
      expect([now.trigger(map, minimap), now.trigger(map, { viewId: null }), now.trigger(map)]).toEqual([true, false, false]);
      now.preview(map);
      expect(shown).not.toHaveBeenCalled();
      now.preview(map, minimap);
      expect(shown).toHaveBeenCalledTimes(1);
      const held = setup('ongoing').registry;
      expect(held.begin(map)).toBeNull();
      expect(held.begin(map, minimap)).not.toBeNull();
      expect(held.begin(map, minimap)).not.toBeNull();
    });

    it('is asked by a menu row opened with them', () => {
      const host = setup('immediate').menuHost();
      host.define({ id: 'm', menu: { name: '', children: { map: pref.action('test.map') } } });
      const disabled = (params?: Record<string, unknown>) => {
        host.open({ menu: 'm', client: { x: 0, y: 0 }, ...(params ? { params } : {}) });
        const row = host.current()?.entries[0];
        return row?.kind === 'item' ? row.disabled : undefined;
      };
      expect([disabled(minimap), disabled()]).toEqual([false, true]);
    });
  });

  it("takes the view and the point an action's tuning supplies, for a menu row as for trigger", () => {
    const deps = createDepRegistry();
    deps.register('ruleCtx', () => () => ctxAllowing('scene.edit'));
    const node = new ActionsNode(null, true, () => deps);
    const reg = node.registry;
    reg.register({
      id: 'test.pin', label: 'Pin', eligible: { when: (ctx) => ctx.viewId === 'minimap' },
      enabled: (_deps, at) => at?.x === 1 || ActionDisabledReason.NotApplicable,
      invoker: { timing: 'immediate', run: () => {} },
    });
    const host = node.menuHost();
    host.define({ id: 'm', menu: { name: '', children: { pin: pref.action('test.pin') } } });
    const asked = () => {
      host.open({ menu: 'm', client: { x: 0, y: 0 } });
      const row = host.current()?.entries[0];
      return { row: row?.kind === 'item' && !row.disabled, trigger: reg.trigger(dynamicActionId('test.pin')) };
    };
    const view = reg.tune('test.pin', { params: { viewId: 'minimap' } });
    expect(asked()).toEqual({ row: false, trigger: false });
    reg.tune('test.pin', { params: () => ({ world: { x: 1, y: 2 } }) });
    expect(asked()).toEqual({ row: true, trigger: true });
    view();
    expect(asked()).toEqual({ row: false, trigger: false });
  });
});
