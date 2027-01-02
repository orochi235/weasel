import { cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { Component, useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

interface SeenProps {
  background?: unknown;
  pages?: unknown;
  minScale?: number;
  onSelectionChange?: (id: string | null) => void;
  specs?: readonly { id?: unknown; pickable?: boolean }[];
  portOptions?: {
    showsPort?: (port: { type?: string }) => boolean;
    fill?: (port: { nodeId: string; type?: string }) => { paint: { color: string; opacity?: number } };
  };
}
const seen: SeenProps[] = [];
const view = { mounts: 0, fits: 0 };
vi.mock('../DiagramView', async () => {
  const { forwardRef, useEffect, useImperativeHandle } = await import('react');
  return {
    DiagramView: forwardRef<{ fit(): void }, SeenProps>(function Seen(props, ref) {
      seen.push(props);
      useImperativeHandle(ref, () => ({ fit: () => { view.fits++; } }), []);
      useEffect(() => {
        view.mounts++;
      }, []);
      return null;
    }),
  };
});

import type { EffectProblem } from './check';
import { EffectChart } from './EffectChart';
import { laneId, lanes } from './lanes';
import { rack } from './rack';
import { nodeGraph } from './nodeGraph';
import { LOOK_THEME } from './draw';
import type { EffectPipeline } from './types';

afterEach(() => {
  cleanup();
  seen.length = 0;
  view.mounts = 0;
  view.fits = 0;
});

describe('EffectChart picking', () => {
  const pipeline = { stages: [{ id: 'blur', title: 'Blur' }], wires: [], clusters: [{ id: 'g', members: ['blur'] }] };

  it('reports a picked stage by its id, and anything else as none', () => {
    const onSelect = vi.fn();
    render(<EffectChart pipeline={pipeline} width={100} height={100} onSelect={onSelect} />);
    const view = seen[seen.length - 1]!;
    view.onSelectionChange!('blur');
    view.onSelectionChange!('g');
    view.onSelectionChange!(null);
    expect(onSelect.mock.calls.map((c) => c[0])).toEqual(['blur', null, null]);
  });

  it('lets the canvas pick a stage and nothing else, so nothing else is left highlighted', () => {
    const typed = { ...pipeline, stages: [{ id: 'blur', title: 'Blur', inputs: [{ id: 'in', type: 'image' }] }] };
    render(<EffectChart pipeline={typed} look={lanes} width={100} height={100} />);
    const pickable = seen[seen.length - 1]!.specs!.filter((s) => s.pickable !== false).map((s) => s.id);
    expect(pickable).toEqual(['blur']);
    expect(seen[seen.length - 1]!.specs!.some((s) => s.id === laneId('image'))).toBe(true);
  });
});

describe('EffectChart port dots under a run', () => {
  const pipeline: EffectPipeline = {
    stages: [
      { id: 'a', title: 'A', outputs: [{ id: 'out', type: 'image' }] },
      { id: 'b', title: 'B', inputs: [{ id: 'in', type: 'image' }] },
    ],
    wires: [{ from: { stage: 'a', port: 'out' }, to: { stage: 'b', port: 'in' } }],
  };
  const opacity = (stage: string) => seen[seen.length - 1]!.portOptions!.fill!({ nodeId: stage, type: 'image' }).paint.opacity;

  it('fades the ports of a stage the run never reached, and only with a run', () => {
    const { rerender } = render(<EffectChart pipeline={pipeline} width={100} height={100} />);
    expect([opacity('a'), opacity('b')]).toEqual([undefined, undefined]);
    rerender(<EffectChart pipeline={pipeline} width={100} height={100} run={{ stages: { a: {} } }} />);
    expect(opacity('a')).toBeUndefined();
    expect(opacity('b')).toBeCloseTo(0.3, 6);
  });
});

describe('EffectChart opening scale', () => {
  const pipeline = { stages: [{ id: 'a', title: 'A' }], wires: [] };

  it('opens no smaller than a readable floor, or the one it is given', () => {
    render(<EffectChart pipeline={pipeline} width={100} height={100} />);
    expect(seen[seen.length - 1]!.minScale).toBe(0.5);
    render(<EffectChart pipeline={pipeline} width={100} height={100} minScale={0.2} />);
    expect(seen[seen.length - 1]!.minScale).toBe(0.2);
  });
});

describe('EffectChart background', () => {
  const pipeline = { stages: [{ id: 'a', title: 'A' }], wires: [] };

  it('hands its background to the view, and none when unset', () => {
    const ground = { color: '#0e151b' };
    render(<EffectChart pipeline={pipeline} width={100} height={100} background={ground} />);
    expect(seen[seen.length - 1]!.background).toBe(ground);
    seen.length = 0;
    render(<EffectChart pipeline={pipeline} width={100} height={100} />);
    expect('background' in seen[seen.length - 1]!).toBe(false);
  });
});

describe('EffectChart ports', () => {
  it('shows the ports a look declares and not the compass defaults', () => {
    render(<EffectChart pipeline={{ stages: [{ id: 'a', title: 'A' }], wires: [] }} width={100} height={100} />);
    const showsPort = seen[seen.length - 1]!.portOptions!.showsPort!;
    expect(showsPort({ type: 'image' })).toBe(true);
    expect(showsPort({})).toBe(false);
  });
});

describe('EffectChart problems', () => {
  const ok: EffectPipeline = { stages: [{ id: 'a', title: 'A' }], wires: [] };
  const bad: EffectPipeline = {
    stages: [{ id: 'a', title: 'A', inputs: [{ id: 'in', type: 't' }] }],
    wires: [{ from: { stage: 'ghost', port: 'out' }, to: { stage: 'a', port: 'in' } }],
  };

  it('calls onProblems when the pipeline changes, not when only the callback does', () => {
    const first = vi.fn();
    const second = vi.fn();
    const third = vi.fn();
    const { rerender } = render(<EffectChart pipeline={ok} width={100} height={100} onProblems={first} />);
    expect(first).toHaveBeenCalledTimes(1);
    rerender(<EffectChart pipeline={ok} width={100} height={100} onProblems={second} />);
    expect(second).not.toHaveBeenCalled();
    rerender(<EffectChart pipeline={bad} width={100} height={100} onProblems={third} />);
    expect(third).toHaveBeenCalledTimes(1);
    expect(third.mock.lastCall![0].map((p: { kind: string }) => p.kind)).toEqual(['missing-stage']);
  });

  it('never calls what onProblems returns', () => {
    const cleanup = vi.fn();
    const onProblems = () => cleanup;
    const { rerender, unmount } = render(<EffectChart pipeline={ok} width={100} height={100} onProblems={onProblems} />);
    rerender(<EffectChart pipeline={bad} width={100} height={100} onProblems={onProblems} />);
    unmount();
    expect(cleanup).not.toHaveBeenCalled();
  });
});

describe('EffectChart and a pipeline rebuilt each render', () => {
  const make = (title = 'A'): EffectPipeline => ({
    stages: [{ id: 'a', title, inputs: [{ id: 'in', type: 't' }] }],
    wires: [{ from: { stage: 'ghost', port: 'out' }, to: { stage: 'a', port: 'in' } }],
  });

  it('keeps the view and stays quiet for a new pipeline object that says the same', () => {
    const onProblems = vi.fn();
    const { rerender } = render(<EffectChart pipeline={make()} width={100} height={100} selected={null} onProblems={onProblems} />);
    rerender(<EffectChart pipeline={make()} width={100} height={100} selected="a" onProblems={onProblems} />);
    expect(view).toEqual({ mounts: 1, fits: 0 });
    expect(onProblems).toHaveBeenCalledTimes(1);
  });

  it('fits again, once, in the same view, for a pipeline that says something else', () => {
    const onProblems = vi.fn();
    const { rerender } = render(<EffectChart pipeline={make()} width={100} height={100} onProblems={onProblems} />);
    rerender(<EffectChart pipeline={make('B')} width={100} height={100} onProblems={onProblems} />);
    expect(view).toEqual({ mounts: 1, fits: 1 });
    expect(onProblems).toHaveBeenCalledTimes(2);
  });

  it('fits again for another look or options, and not for another selection', () => {
    const pipeline = make();
    const { rerender } = render(<EffectChart pipeline={pipeline} width={100} height={100} selected={null} />);
    rerender(<EffectChart pipeline={pipeline} width={100} height={100} selected="a" />);
    expect(view).toEqual({ mounts: 1, fits: 0 });
    rerender(<EffectChart pipeline={pipeline} look={rack} width={100} height={100} selected="a" />);
    expect(view).toEqual({ mounts: 1, fits: 1 });
    rerender(<EffectChart pipeline={pipeline} look={rack} options={{ direction: 'down' }} width={100} height={100} selected="a" />);
    expect(view).toEqual({ mounts: 1, fits: 2 });
  });

  it('keeps the view through a new run, and hands it the run painted on', () => {
    const pipeline = make();
    const { rerender } = render(<EffectChart pipeline={pipeline} width={100} height={100} />);
    rerender(<EffectChart pipeline={pipeline} run={{ stages: { a: { cost: 3 } } }} width={100} height={100} />);
    rerender(<EffectChart pipeline={pipeline} run={{ stages: { a: { cost: 4 } } }} width={100} height={100} />);
    expect(view).toEqual({ mounts: 1, fits: 0 });
    const specs = (seen[seen.length - 1] as { specs: { id: string; data: { text?: string } }[] }).specs;
    expect(specs.find((s) => s.id === 'a/cost')?.data.text).toBe('4 ms');
  });

  it('settles under a parent that builds the pipeline inline and keeps the problems in state', () => {
    let renders = 0;
    function Parent() {
      const [problems, setProblems] = useState<readonly EffectProblem[]>([]);
      renders++;
      return (
        <EffectChart
          pipeline={make()}
          width={100}
          height={100}
          // Capped, so a loop ends the test instead of hanging it.
          onProblems={(found) => { if (renders < 20) setProblems(found); }}
          className={`n${problems.length}`}
        />
      );
    }
    render(<Parent />);
    expect(renders).toBeLessThan(5);
  });
});

it('passes a custom look’s placed pages and page fill to the view', () => {
  const pipeline = { stages: [], wires: [] };
  const look = () => {
    const drawn = nodeGraph(pipeline);
    return {
      ...drawn,
      data: { ...drawn.data, pages: [{ id: 'one', width: 200, height: 100 }, { id: 'two', width: 150, height: 100 }] },
      scene: { ...drawn.scene, theme: { ...LOOK_THEME, page: '#123456' } },
    };
  };
  const { rerender } = render(<EffectChart pipeline={pipeline} look={look} />);
  const pages = seen.at(-1)?.pages;
  expect(pages).toMatchObject({ placed: [{ id: 'one' }, { id: 'two' }], fill: '#123456' });
  rerender(<EffectChart pipeline={pipeline} look={look} run={{ stages: {} }} />);
  expect(seen.at(-1)?.pages).toBe(pages);
});

it('lets a diagnostics callback recover from a look that refuses the pipeline', () => {
  const pipeline = { stages: [{ id: '~source', title: 'Source' }], wires: [] };
  const reported = vi.fn();
  function Recover() {
    const [useLanes, setUseLanes] = useState(true);
    return <EffectChart pipeline={pipeline} {...(useLanes ? { look: lanes } : {})} onProblems={(problems) => {
      reported(problems);
      setUseLanes(false);
    }} />;
  }
  render(<Recover />);
  expect(reported).toHaveBeenCalledWith([expect.objectContaining({ kind: 'reserved-id' })]);
  expect(seen.at(-1)?.specs).toEqual(expect.arrayContaining([expect.objectContaining({ id: '~source' })]));
});

it('reports diagnostics before the build failure reaches an error boundary', () => {
  const events: string[] = [];
  class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError() {
      return { failed: true };
    }
    componentDidCatch(error: Error) {
      events.push(error.message);
    }
    render() {
      return this.state.failed ? null : this.props.children;
    }
  }
  render(<Boundary><EffectChart pipeline={{ stages: [{ id: '~source', title: 'Source' }], wires: [] }}
    look={lanes} onProblems={(problems) => events.push(...problems.map((problem) => problem.kind))} /></Boundary>);
  expect(events).toEqual(['reserved-id', expect.stringContaining('~source')]);
});
