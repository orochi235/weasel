import { describe, expect, it } from 'vitest';
import { act, render, renderHook } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { createScene } from '../scene';
import { createEditingSession, type EditingSession } from './editingSession';
import { useEditingSession } from './useEditingSession';
import type { RectPose } from '../types';
import type { NodeId } from '@weasel-js/routing';

const box = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });

function makeScene() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const id = scene.add({ kind: 'mark', layer: 'main', pose: box(0), data: {} });
  return { scene, id };
}
type Session = EditingSession<object, 'main', RectPose>;

/** A child whose layout effect tries one write each commit, and records whether it went in. */
function Writer({ session, id, x, wrote }: { session: Session; id: NodeId; x: number; wrote: boolean[] }) {
  useLayoutEffect(() => {
    try {
      session.setPose(id, box(x));
      wrote.push(true);
    } catch {
      wrote.push(false);
    }
  }, [session, id, x, wrote]);
  return null;
}

function Host({ scene, readOnly, id, x, wrote }: {
  scene: ReturnType<typeof makeScene>['scene']; readOnly: boolean; id: NodeId; x: number; wrote: boolean[];
}) {
  const session = useEditingSession(scene, { readOnly });
  return <Writer session={session} id={id} x={x} wrote={wrote} />;
}

describe('useEditingSession', () => {
  it('turns the switch before a child\'s layout effect in the commit that turns it, on and off', () => {
    const { scene, id } = makeScene();
    const wrote: boolean[] = [];
    const view = render(<Host scene={scene} readOnly={false} id={id} x={1} wrote={wrote} />);
    view.rerender(<Host scene={scene} readOnly id={id} x={2} wrote={wrote} />);
    view.rerender(<Host scene={scene} readOnly={false} id={id} x={3} wrote={wrote} />);
    expect(wrote).toEqual([true, false, true]);
    expect(scene.get(id)?.pose).toEqual(box(3));
  });

  it('tells its subscribers once the switch has turned', () => {
    const { scene } = makeScene();
    const { result, rerender } = renderHook(({ readOnly }) => useEditingSession(scene, { readOnly }), { initialProps: { readOnly: false } });
    let heard = 0;
    result.current.subscribe(() => { heard += 1; });
    rerender({ readOnly: true });
    expect(heard).toBe(1);
  });

  it('follows a source session turned with no host render, and stops when unmounted', () => {
    const { scene } = makeScene();
    const source = createEditingSession(scene);
    const { result, unmount } = renderHook(() => useEditingSession(source));
    const held = result.current;
    act(() => source.setReadOnly(true));
    expect(held.readOnly).toBe(true);
    act(() => source.setReadOnly(false));
    expect(held.readOnly).toBe(false);
    unmount();
    source.setReadOnly(true);
    expect(held.readOnly).toBe(false);
  });

  it('keeps a host\'s own switch until the source turns, and follows a swapped source', () => {
    const { scene } = makeScene();
    const first = createEditingSession(scene);
    const second = createEditingSession(scene, { readOnly: true });
    const { result, rerender } = renderHook(({ source }) => useEditingSession(source), { initialProps: { source: first } });
    const held = result.current;
    act(() => held.setReadOnly(true));
    scene.add({ kind: 'mark', layer: 'main', pose: box(5), data: {} });
    expect(held.readOnly).toBe(true);
    rerender({ source: second });
    expect(result.current).toBe(held);
    expect(held.readOnly).toBe(true);
    act(() => second.setReadOnly(false));
    expect(held.readOnly).toBe(false);
    act(() => first.setReadOnly(true));
    expect(held.readOnly).toBe(false);
  });

  it.each([false, true])('takes a replacement source’s value of %s after a local override', (readOnly) => {
    const { scene } = makeScene();
    const first = createEditingSession(scene, { readOnly });
    const second = createEditingSession(scene, { readOnly });
    const { result, rerender } = renderHook(({ source }) => useEditingSession(source), { initialProps: { source: first } });
    act(() => result.current.setReadOnly(!readOnly));
    rerender({ source: second });
    expect(result.current.readOnly).toBe(readOnly);
  });

  it('turns a chain of followers before a child can write in the source commit', () => {
    const { scene, id } = makeScene();
    const wrote: boolean[] = [];
    function Follower({ source, x }: { source: Session; x: number }) {
      const follower = useEditingSession(source);
      return <Writer session={follower} id={id} x={x} wrote={wrote} />;
    }
    function Source({ readOnly, x }: { readOnly: boolean; x: number }) {
      const source = useEditingSession(scene, { readOnly });
      const follower = useEditingSession(source);
      return <Follower source={follower} x={x} />;
    }
    const view = render(<Source readOnly={false} x={1} />);
    view.rerender(<Source readOnly x={2} />);
    view.rerender(<Source readOnly={false} x={3} />);
    expect(wrote).toEqual([true, false, true]);
  });

  it('an explicit option wins over the source', () => {
    const { scene } = makeScene();
    const source = createEditingSession(scene);
    const { result } = renderHook(() => useEditingSession(source, { readOnly: false }));
    act(() => source.setReadOnly(true));
    expect(result.current.readOnly).toBe(false);
  });
});
