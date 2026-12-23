import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { useContext, useEffect } from 'react';
import { ActionsProvider, actionsNodeOf, useActionsRegistry } from './ActionsProvider';
import { ActiveToolContextProvider, ActiveToolNodeContext, useActiveToolContext, type ToolNode } from './activeToolContext';
import { DepRegistryProvider, useDepRegistry, type DepName, type DepRegistry } from './depRegistry';
import type { ActionsRegistry } from './registry';
import { InputScope } from './inputScope';

const probe = 'probe' as DepName;

/** Canvases under one root, and what the root's reads answer whenever any of its three trees announces a change. */
function rig() {
  const inner: Record<string, ActionsRegistry> = {};
  const seen: string[] = [];
  let actions!: ActionsRegistry;
  let deps!: DepRegistry;
  let tools!: ToolNode;
  function Outer() {
    actions = useActionsRegistry()!;
    deps = useDepRegistry();
    tools = useContext(ActiveToolNodeContext)!;
    return null;
  }
  function Canvas({ name }: { name: string }) {
    const own = useActionsRegistry()!;
    const ownDeps = useDepRegistry();
    const { setActive } = useActiveToolContext();
    useEffect(() => {
      inner[name] = own;
      setActive(name);
      const releases = [
        ownDeps.register(probe, () => name as never),
        own.register({ id: 'test.where', label: name, invoker: { timing: 'immediate', run: () => {} } }),
      ];
      return () => { for (const release of releases) release(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per mount: the tool value is new on every change
    }, []);
    return null;
  }
  const page = (names: string[]) => (
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>
          <Outer />
          {names.map((n) => <InputScope key={n}><Canvas name={n} /></InputScope>)}
        </ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>
  );
  const { rerender } = render(page(['a', 'b']));
  const listen = () => {
    const read = (tree: string) => () => {
      const label = actions.list().find((a) => a.id === 'test.where')?.label;
      seen.push(`${tree}: ${label} ${String(deps.get(probe))} ${tools.snapshot().active}`);
    };
    actions.subscribe(read('actions'));
    deps.subscribe!(read('deps'));
    tools.subscribe(read('tools'));
  };
  return { inner, seen, listen, show: (names: string[]) => { rerender(page(names)); } };
}

const all = (name: string) => ['deps', 'tools', 'actions'].map((tree) => `${tree}: ${name} ${name} ${name}`);

describe('the actions, deps and tools of an <InputScope>', () => {
  it('are all on the canvas activated by the time any of them announces it', () => {
    const r = rig();
    act(() => actionsNodeOf(r.inner.a!)!.activate({ keys: false }));
    r.listen();
    act(() => actionsNodeOf(r.inner.b!)!.activate({ keys: false }));
    expect(r.seen).toEqual(all('b'));
  });

  it('are all on a canvas that mounts by the time any of them announces it', () => {
    const r = rig();
    r.listen();
    act(() => { r.show(['a', 'b', 'c']); });
    expect(r.seen.slice(-3)).toEqual(all('c'));
    expect(r.seen.filter((s) => !all('b').includes(s) && !all('c').includes(s))).toEqual([]);
  });

  it('are all off a canvas that unmounts by the time any of them announces it', () => {
    const r = rig();
    act(() => actionsNodeOf(r.inner.b!)!.activate({ keys: false }));
    r.listen();
    act(() => { r.show(['a']); });
    expect(r.seen.slice(0, 3)).toEqual(all('a'));
  });
});
