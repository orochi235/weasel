import { describe, expect, it, vi } from 'vitest';
import { useEffect, type ReactNode } from 'react';
import { render } from '@testing-library/react';
import type { Action, ActionsProp, ActionsRegistry } from '@weasel-js/routing';
import { ActionsProvider, InputScope, useActionsRegistry } from '@weasel-js/routing/react';
import { useActionsPropResolver } from './useActionsPropResolver';
import { pref } from '@weasel-js/prefs-schema';

/** Past the quiet the resolver waits for before warning of a partial entry with nothing to merge onto. */
const QUIET = 1000;
const action = (id: string, label: string): Action => ({ id, label, invoker: { kind: 'immediate', run: () => {} } } as unknown as Action);

/** Resolves `actions`, then registers `late` in a later effect of the same commit, as a tool's actions are. */
function Canvas({ actions, late, onReg }: { actions: ActionsProp; late: Action; onReg: (r: ActionsRegistry) => void }): ReactNode {
  const reg = useActionsRegistry()!;
  useActionsPropResolver(actions, []);
  useEffect(() => reg.register(late), [reg, late]);
  onReg(reg);
  return null;
}

describe('useActionsPropResolver', () => {
  const mount = (actions: ActionsProp, late: Action) => {
    let reg: ActionsRegistry | null = null;
    const out = render(<ActionsProvider><Canvas actions={actions} late={late} onReg={(r) => { reg = r; }} /></ActionsProvider>);
    return { ...out, reg: () => reg!, rerenderLate: (next: Action) => out.rerender(<ActionsProvider><Canvas actions={actions} late={next} onReg={(r) => { reg = r; }} /></ActionsProvider>) };
  };

  it('merges a partial entry onto an action registered after it, with no warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { reg } = mount({ 'tool.sides': { label: 'Sides' } }, action('tool.sides', 'Adjust sides'));
    expect(reg().list().find((a) => a.id === 'tool.sides')?.label).toBe('Sides');
    await Promise.resolve();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('keeps the descriptors it registered when a render passes the same entries in a fresh literal', () => {
    const run = (): void => {};
    let reg: ActionsRegistry | null = null;
    const sides = action('tool.sides', 'Adjust sides');
    const tree = (label: string) => (
      <ActionsProvider>
        <Canvas
          actions={{ 'tool.sides': { label }, own: { id: 'own', label: 'Own', invoker: { timing: 'immediate', run } } }}
          late={sides} onReg={(r) => { reg = r; }}
        />
      </ActionsProvider>
    );
    const live = () => ['tool.sides', 'own'].map((key) => reg!.reflection!.entries().find((e) => e.key === key)!.live.value);
    const out = render(tree('Sides'));
    const before = live();
    out.rerender(tree('Sides'));
    expect(live()[0]).toBe(before[0]);
    expect(live()[1]).toBe(before[1]);
    out.rerender(tree('Corners'));
    expect(live()[0]!.label).toBe('Corners');
  });

  it("puts an entry's settings form in place of the action's variants, and variants in place of a form", () => {
    const variants = [{ key: 'six', label: 'Six', params: { sides: 6 } }];
    const settings = { schema: pref.group('Sides', {}), read: () => ({ values: {} }) };
    const formOf = (reg: ActionsRegistry) => {
      const { variants: v, settings: s } = reg.list().find((a) => a.id === 'tool.sides')!;
      return { variants: v, settings: s };
    };
    const varied = mount({ 'tool.sides': { settings } }, { ...action('tool.sides', 'Adjust sides'), variants, settings: undefined });
    expect(formOf(varied.reg())).toEqual({ settings });
    varied.unmount();
    const formed = mount({ 'tool.sides': { variants } }, { ...action('tool.sides', 'Adjust sides'), variants: undefined, settings });
    expect(formOf(formed.reg())).toEqual({ variants });
    formed.unmount();
    const labeled = mount({ 'tool.sides': { label: 'Sides' } }, { ...action('tool.sides', 'Adjust sides'), variants, settings: undefined });
    expect(formOf(labeled.reg())).toEqual({ variants });
  });

  it('warns of a partial entry no action ever takes', () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mount({ 'nobody.home': { label: 'Nobody' } }, action('tool.sides', 'Adjust sides'));
    vi.advanceTimersByTime(QUIET);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    vi.useRealTimers();
  });

  it('does not warn of a partial entry whose action registers a commit later, as a contribution installed on ready does', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const actions = { 'tool.sides': { label: 'Sides' } };
    let reg: ActionsRegistry | null = null;
    const Resolver = () => { reg = useActionsRegistry()!; useActionsPropResolver(actions, []); return null; };
    const Late = () => {
      const r = useActionsRegistry()!;
      useEffect(() => r.register(action('tool.sides', 'Adjust sides')), [r]);
      return null;
    };
    const out = render(<ActionsProvider><Resolver /></ActionsProvider>);
    await Promise.resolve();
    out.rerender(<ActionsProvider><Resolver /><Late /></ActionsProvider>);
    vi.advanceTimersByTime(QUIET);
    expect(warn).not.toHaveBeenCalled();
    expect(reg!.list().find((a) => a.id === 'tool.sides')?.label).toBe('Sides');
    warn.mockRestore();
    vi.useRealTimers();
  });

  it('warns of a partial entry once the action it merged onto goes away', () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const actions = { 'tool.sides': { label: 'Sides' } };
    const Resolver = () => { useActionsPropResolver(actions, []); return null; };
    const Default = () => {
      const reg = useActionsRegistry()!;
      useEffect(() => reg.register(action('tool.sides', 'Adjust sides')), [reg]);
      return null;
    };
    const out = render(<ActionsProvider><Resolver /><Default /></ActionsProvider>);
    vi.advanceTimersByTime(QUIET);
    expect(warn).not.toHaveBeenCalled();
    out.rerender(<ActionsProvider><Resolver /></ActionsProvider>);
    vi.advanceTimersByTime(QUIET);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    vi.useRealTimers();
  });

  it('keeps the merge on top when the action re-registers', () => {
    const actions = { 'tool.sides': { label: 'Sides' } };
    const m = mount(actions, action('tool.sides', 'Adjust sides'));
    m.rerenderLate(action('tool.sides', 'Adjust sides again'));
    expect(m.reg().list().find((a) => a.id === 'tool.sides')?.label).toBe('Sides');
  });

  it('leaves an action registered after actions={null} live, as a tool\'s own are', () => {
    const { reg } = mount(null, action('tool.sides', 'Adjust sides'));
    expect(reg().list().map((a) => a.id)).toContain('tool.sides');
  });

  it("re-merges onto the default once a sibling canvas's merge beneath it unmounts", () => {
    const run = () => {};
    const forA = { 'tool.sides': { invoker: { kind: 'immediate', run } } } as never;
    const forB = { 'tool.sides': { label: 'B' } };
    const A = () => { useActionsPropResolver(forA, []); return null; };
    const B = ({ onReg }: { onReg: (r: ActionsRegistry) => void }) => {
      onReg(useActionsRegistry()!);
      useActionsPropResolver(forB, []);
      return null;
    };
    const Default = () => {
      const reg = useActionsRegistry()!;
      useEffect(() => reg.register(action('tool.sides', 'Adjust sides')), [reg]);
      return null;
    };
    let reg: ActionsRegistry | null = null;
    const tree = (withA: boolean) => (
      <ActionsProvider><Default />{withA ? <A /> : null}<B onReg={(r) => { reg = r; }} /></ActionsProvider>
    );
    const out = render(tree(true));
    const live = () => reg!.list().find((a) => a.id === 'tool.sides') as unknown as { label: string; invoker: { run: unknown } };
    expect(live().label).toBe('B');
    expect(live().invoker.run).toBe(run);
    out.rerender(tree(false));
    expect(live().label).toBe('B');
    expect(live().invoker.run).not.toBe(run);
  });
  it('settles two canvases merging onto one id of a shared registry, each merge laid over the other', () => {
    const run = () => {};
    const forA = { 'tool.sides': { label: 'A' } };
    const forB = { 'tool.sides': { invoker: { kind: 'immediate', run } } } as never;
    const A = () => { useActionsPropResolver(forA, []); return null; };
    const B = () => { useActionsPropResolver(forB, []); return null; };
    let reg: ActionsRegistry | null = null;
    const Default = () => {
      reg = useActionsRegistry()!;
      useEffect(() => reg!.register(action('tool.sides', 'Adjust sides')), []);
      return null;
    };
    render(<ActionsProvider><Default /><B /><A /></ActionsProvider>);
    const register = vi.spyOn(reg!, 'register');
    const live = () => reg!.list().find((a) => a.id === 'tool.sides') as unknown as { label: string; invoker: { run: unknown } };
    expect(live().label).toBe('A');
    expect(live().invoker.run).toBe(run);
    const off = reg!.register(action('unrelated', 'U'));
    off();
    expect(register).toHaveBeenCalledTimes(1);
    expect(reg!.reflection!.entries().find((e) => e.key === 'tool.sides')!.shadowed).toHaveLength(2);
  });

  it('inherits from an outer registration that shadows another still-held action', () => {
    const prop = { 'tool.sides': { label: 'Canvas' } };
    const scopes = new Map<boolean, ActionsRegistry>();
    function Probe({ inner = false }: { inner?: boolean }) {
      const reg = useActionsRegistry()!;
      scopes.set(inner, reg);
      useActionsPropResolver(inner ? prop : undefined, []);
      return null;
    }
    render(<ActionsProvider><Probe /><InputScope><Probe inner /></InputScope></ActionsProvider>);
    const outer = scopes.get(false)!;
    const inner = scopes.get(true)!;
    const old = action('tool.sides', 'Outer');
    const newer = { ...action('tool.sides', 'Replacement'), invoker: { ...old.invoker } } as Action;
    outer.register(old);
    const off = outer.register(newer);
    const shown = () => inner.reflection!.entries().find((e) => e.key === 'tool.sides')?.value.invoker;
    expect(shown()).toBe(newer.invoker);
    off();
    expect(shown()).toBe(old.invoker);
  });

  it('keeps the same full merge and its settings through a mute', () => {
    const base = { ...action('tool.sides', 'Outer'), settings: { fields: [] } } as unknown as Action;
    const { reg } = mount({ 'tool.sides': action('tool.sides', 'Canvas') }, base);
    const shown = () => reg().reflection!.entries().find((e) => e.key === 'tool.sides')?.value;
    const merged = shown();
    const off = reg().mute('tool.sides');
    expect(shown()).toBe(merged);
    off();
    expect(shown()?.settings).toBe(base.settings);
  });

  it("re-merges onto an outer scope's action when that scope registers it anew", () => {
    const forCanvas = { 'tool.sides': { label: 'Mine' } };
    const Outer = ({ run }: { run: () => void }) => {
      const reg = useActionsRegistry()!;
      useEffect(() => reg.register({ ...action('tool.sides', 'Outer'), invoker: { kind: 'immediate', run } } as unknown as Action), [reg, run]);
      return null;
    };
    let reg: ActionsRegistry | null = null;
    const Inner = () => {
      reg = useActionsRegistry()!;
      useActionsPropResolver(forCanvas, []);
      return null;
    };
    const tree = (run: () => void) => (
      <ActionsProvider><Outer run={run} /><InputScope><Inner /></InputScope></ActionsProvider>
    );
    const first = () => {};
    const second = () => {};
    const out = render(tree(first));
    const live = () => reg!.list().find((a) => a.id === 'tool.sides') as unknown as { label: string; invoker: { run: unknown } };
    expect(live().label).toBe('Mine');
    expect(live().invoker.run).toBe(first);
    out.rerender(tree(second));
    expect(live().label).toBe('Mine');
    expect(live().invoker.run).toBe(second);
  });

  it('warns once of a partial entry no action takes, though an inline prop re-applies every render', () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const Inline = () => { useActionsPropResolver({ 'nobody.home': { label: 'Nobody' }, 'tool.sides': { id: 'elsewhere', label: 'S' } }, []); return null; };
    const Default = () => {
      const reg = useActionsRegistry()!;
      useEffect(() => reg.register(action('tool.sides', 'Adjust sides')), [reg]);
      return null;
    };
    const out = render(<ActionsProvider><Default /><Inline /></ActionsProvider>);
    out.rerender(<ActionsProvider><Default /><Inline /></ActionsProvider>);
    out.rerender(<ActionsProvider><Default /><Inline /></ActionsProvider>);
    vi.advanceTimersByTime(QUIET);
    out.rerender(<ActionsProvider><Default /><Inline /></ActionsProvider>);
    vi.advanceTimersByTime(QUIET);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
    vi.useRealTimers();
  });

  it('merges onto the registered descriptor, not the wrapped copy the registry lists, and leaves it be', () => {
    const run = () => {};
    const withForm = { ...action('tool.sides', 'Adjust sides'), params: { fields: [] }, invoker: { kind: 'immediate', run } } as unknown as Action;
    const { reg } = mount({ 'tool.sides': { label: 'Sides' } }, withForm);
    const register = vi.spyOn(reg(), 'register');
    const entry = reg().reflection!.entries().find((e) => e.key === 'tool.sides')!;
    expect(entry.live.value.label).toBe('Sides');
    expect((entry.live.value.invoker as { run: unknown }).run).toBe(run);
    const off = reg().register(action('unrelated', 'U'));
    expect(register).toHaveBeenCalledTimes(1);
    off();
  });

  it('registers a full entry whose id differs from its slot under the slot, and leaves it be', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const full = action('elsewhere', 'Mine');
    const { reg } = mount({ 'my.action': full }, action('tool.sides', 'Adjust sides'));
    const register = vi.spyOn(reg(), 'register');
    const ids = reg().list().map((a) => a.id);
    expect(ids).toContain('my.action');
    expect(ids).not.toContain('elsewhere');
    const off = reg().register(action('unrelated', 'U'));
    expect(register).toHaveBeenCalledTimes(1);
    off();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('registers a complete entry with no id under its slot, with no warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { id: _id, ...full } = action('ignored', 'Go');
    void _id;
    const { reg } = mount({ 'my.action': full } as ActionsProp, action('tool.sides', 'Adjust sides'));
    expect(reg().list().find((a) => a.id === 'my.action')?.label).toBe('Go');
    await Promise.resolve();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('mutes exactly the defaults under actions={null}, whenever they register', () => {
    const Early = () => {
      const reg = useActionsRegistry()!;
      useEffect(() => {
        const offs = [reg.register(action('kit.default', 'Default')), reg.register(action('tool.own', 'Own'))];
        return () => { for (const off of offs) off(); };
      }, [reg]);
      return null;
    };
    let reg: ActionsRegistry | null = null;
    const Canvas = ({ late }: { late: Action }) => {
      reg = useActionsRegistry()!;
      useActionsPropResolver(null, ['kit.default', 'kit.late']);
      useEffect(() => reg!.register(late), [late]);
      return null;
    };
    const out = render(<ActionsProvider><Early /><Canvas late={action('kit.late', 'Late')} /></ActionsProvider>);
    const ids = () => reg!.list().map((a) => a.id);
    expect(ids()).toContain('tool.own');
    expect(ids()).not.toContain('kit.default');
    expect(ids()).not.toContain('kit.late');
    out.rerender(<ActionsProvider><Early /><Canvas late={action('kit.late', 'Late again')} /></ActionsProvider>);
    expect(ids()).not.toContain('kit.late');
  });
});
