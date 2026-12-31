/** What stays mounted, and what moves, as `isolate` or the scope above a provider changes. */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { useEffect, type ReactNode } from 'react';
import { act, createEvent, fireEvent, render } from '@testing-library/react';
import {
  useAction, useActionsRegistry, useDepSource, useMenuHost, useOptionalActiveToolContext, useOptionalDepRegistry,
  usePointerContext, useSelectionContext,
} from '@weasel-js/routing/react';
import type { Action, DepName, DepSource } from '@weasel-js/routing';
import { asNodeId } from 'core/scene/types';
import { useScene } from 'core/scene/useScene';
import { SceneCanvas } from './canvas/SceneCanvas/SceneCanvas';
import { WeaselProvider } from './WeaselProvider';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});

const DEP = 'test.dep' as DepName;
const SOURCE = (() => 'here') as unknown as DepSource<DepName>;
const ACTION: Action = { id: 'test.act', label: 'Act', invoker: { timing: 'immediate', run: () => {} } };

function useSeen() {
  return {
    actions: useActionsRegistry(), deps: useOptionalDepRegistry(), tool: useOptionalActiveToolContext(),
    selection: useSelectionContext(), pointer: usePointerContext(), menus: useMenuHost(),
  };
}
type Seen = ReturnType<typeof useSeen>;

/** What a reader in this scope finds of the canvas's registrations and publishes. */
function reaches(seen: Seen) {
  return {
    action: seen.actions!.list().some((a) => a.id === ACTION.id),
    dep: seen.deps!.get(DEP) === 'here',
    selection: [...seen.selection!.selection],
    pointer: seen.pointer!.getDropPoint() !== null,
  };
}

const at: Record<string, Seen> = {};
function Reader({ name }: { name: string }) {
  const seen = useSeen();
  useEffect(() => { at[name] = seen; });
  return null;
}

let mounts = 0;
let select: (id: string) => void;
function Registrations() {
  useAction(ACTION);
  useDepSource(DEP, SOURCE);
  useEffect(() => { mounts++; }, []);
  return null;
}
function Canvas() {
  const scene = useScene<{ id: string }>({ items: [{ id: 'a' }] });
  useEffect(() => { select = (id) => scene.setSelection([asNodeId(id)]); }, [scene]);
  return <SceneCanvas scene={scene} width={64} height={64} layers={{}}><Registrations /></SceneCanvas>;
}

const nested = (isolate: boolean) => (
  <WeaselProvider>
    <Reader name="outer" />
    <WeaselProvider isolate={isolate}><Reader name="inner" /><Canvas /></WeaselProvider>
  </WeaselProvider>
);

function hover(container: HTMLElement) {
  const canvas = container.querySelector('canvas')!;
  const move = createEvent.pointerMove(canvas, { pointerId: 1 });
  Object.defineProperties(move, { clientX: { value: 5 }, clientY: { value: 6 } });
  fireEvent(canvas, move);
}

const ALL = { action: true, dep: true, selection: ['a'], pointer: true };
const NOTHING = { action: false, dep: false, selection: [], pointer: false };

describe('WeaselProvider, switching scopes', () => {
  it('moves what a mounted canvas registers and publishes as `isolate` turns on and off', () => {
    mounts = 0;
    const { rerender, container } = render(nested(false));
    act(() => { select('a'); });
    hover(container);
    expect(reaches(at.outer!)).toEqual(ALL);

    rerender(nested(true));
    hover(container);
    expect(reaches(at.inner!)).toEqual(ALL);
    expect(reaches(at.outer!)).toEqual(NOTHING);
    expect(at.inner!.menus).not.toBe(at.outer!.menus);

    rerender(nested(false));
    hover(container);
    expect(reaches(at.outer!)).toEqual(ALL);
    expect(at.inner!.actions).toBe(at.outer!.actions);
    expect(at.inner!.menus).toBe(at.outer!.menus);
    expect(mounts).toBe(1);
  });

  it('starts an isolated scope on the tool in effect, then keeps the two apart', () => {
    const tree = (isolate: boolean) => (
      <WeaselProvider>
        <Reader name="outer" />
        <WeaselProvider isolate={isolate}><Reader name="inner" /></WeaselProvider>
      </WeaselProvider>
    );
    const { rerender } = render(tree(false));
    act(() => { at.outer!.tool!.setActive('pen'); });
    rerender(tree(true));
    expect(at.inner!.tool!.active).toBe('pen');
    act(() => { at.inner!.tool!.setActive('hand'); });
    expect(at.outer!.tool!.active).toBe('pen');
    rerender(tree(false));
    expect(at.inner!.tool!.active).toBe('pen');
  });

  it('gives a provider isolated from the start no tool', () => {
    render(
      <WeaselProvider>
        <Reader name="outer" />
        <WeaselProvider isolate><Reader name="inner" /></WeaselProvider>
      </WeaselProvider>,
    );
    act(() => { at.outer!.tool!.setActive('pen'); });
    expect(at.inner!.tool!.active).toBeNull();
  });

  it('follows the outer provider to another one without remounting', () => {
    mounts = 0;
    function Outer({ alt, children }: { alt: boolean; children: ReactNode }) {
      return (
        <WeaselProvider>
          <Reader name="first" />
          <WeaselProvider isolate={alt}><Reader name="second" />{children}</WeaselProvider>
        </WeaselProvider>
      );
    }
    const tree = (alt: boolean) => (
      <Outer alt={alt}><WeaselProvider><Reader name="inner" /><Canvas /></WeaselProvider></Outer>
    );
    const { rerender } = render(tree(false));
    expect(at.inner!.actions).toBe(at.first!.actions);
    rerender(tree(true));
    expect(at.inner!.actions).toBe(at.second!.actions);
    expect(at.inner!.selection).toBe(at.second!.selection);
    expect(at.inner!.pointer).toBe(at.second!.pointer);
    expect(reaches(at.second!).action).toBe(true);
    expect(reaches(at.first!).action).toBe(false);
    expect(mounts).toBe(1);
  });
});
