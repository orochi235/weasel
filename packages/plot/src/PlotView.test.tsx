import { act, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PlotMeasure } from './measure';
import type { PieData } from './pie/types';
import { createPlotScene, PlotView, type PlotScene } from './PlotView';
import { plotRootOf, plotRootsIn, plotSpecs, replacePlotData } from './plotScene';
import { PLOT_THEME } from './theme';
import { createPlotEditingContribution } from './editing/createPlotEditingContribution';

vi.mock('./editing/createPlotEditingContribution', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./editing/createPlotEditingContribution')>();
  return { ...actual, createPlotEditingContribution: vi.fn(actual.createPlotEditingContribution) };
});

const PIE: PieData = { kind: 'pie', title: 'Pets', slices: [{ label: 'Dogs', value: 3 }, { label: 'Cats', value: 2 }] };
const measure: PlotMeasure = (text) => ({ width: text.length * 7, height: 14 });

describe('PlotView', () => {
  it('reports no edit when its data comes from props', () => {
    const onChange = vi.fn();
    const { rerender } = render(<PlotView data={PIE} onChange={onChange} width={400} height={300} measure={measure} />);
    rerender(<PlotView data={{ ...PIE, title: 'Animals' }} onChange={onChange} width={400} height={300} measure={measure} />);
    rerender(<PlotView data={{ ...PIE, title: 'Animals' }} onChange={onChange} width={500} height={300} measure={measure} />);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('is the positioned box its text editor is placed in', () => {
    const { container } = render(<PlotView data={PIE} width={400} height={300} measure={measure} />);
    const host = container.querySelector<HTMLElement>('[data-wzl-plot]')!;
    expect(host.style.position).toBe('relative');
  });

  it('redraws with a new measure', () => {
    const { rerender } = render(<PlotView data={PIE} width={400} height={300} measure={measure} />);
    const wider = vi.fn<PlotMeasure>((text) => ({ width: text.length * 9, height: 14 }));
    rerender(<PlotView data={PIE} width={400} height={300} measure={wider} />);
    expect(wider).toHaveBeenCalled();
  });

  it('keeps its editing across renders that pass a new measure function', () => {
    const made = vi.mocked(createPlotEditingContribution);
    const { rerender } = render(<PlotView data={PIE} width={400} height={300} measure={(t) => measure(t, { fontFamily: 'x', fontSize: 1 })} />);
    const before = made.mock.calls.length;
    rerender(<PlotView data={PIE} width={400} height={300} measure={(t) => measure(t, { fontFamily: 'x', fontSize: 1 })} />);
    rerender(<PlotView data={PIE} width={400} height={300} measure={(t) => measure(t, { fontFamily: 'x', fontSize: 1 })} />);
    expect(made.mock.calls.length).toBe(before);
  });
});

describe('PlotView on a host scene', () => {
  const DARK = { ...PLOT_THEME, axis: '#123456' };
  const root = (scene: PlotScene) => plotRootOf(scene.get(plotRootsIn(scene)[0]!))!;
  const rootPose = (scene: PlotScene) => scene.get(plotRootsIn(scene)[0]!)!.pose;
  const commit = (scene: PlotScene, data: PieData, label: string) =>
    act(() => replacePlotData(scene, plotRootsIn(scene)[0]!, data, { label, measure }));

  it('keeps a canvas edit and a host edit as separate undo entries in one history', () => {
    const scene = createPlotScene(PIE, { width: 400, height: 300, measure });
    render(<PlotView scene={scene} width={400} height={300} measure={measure} />);
    const moved = { ...PIE, slices: [{ label: 'Dogs', value: 5 }, PIE.slices[1]!] };
    const retitled = { ...moved, title: 'Animals' };
    commit(scene, moved, 'Drag slice');
    commit(scene, retitled, 'Edit title');
    act(() => scene.history.undo());
    expect(root(scene).data).toEqual(moved);
    act(() => scene.history.undo());
    expect(root(scene).data).toEqual(PIE);
    act(() => scene.history.redo());
    expect(root(scene).data).toEqual(moved);
  });

  it('keeps the history past an unmount, redrawing for the size and theme it is shown at again', () => {
    const scene = createPlotScene(PIE, { width: 400, height: 300, measure });
    const first = render(<PlotView scene={scene} width={400} height={300} measure={measure} />);
    commit(scene, { ...PIE, title: 'Animals' }, 'Edit title');
    first.unmount();
    render(<PlotView scene={scene} width={600} height={300} theme={DARK} measure={measure} />);
    expect(rootPose(scene)).toMatchObject({ width: 600, height: 300 });
    expect(root(scene).theme).toBe(DARK);
    act(() => scene.history.undo());
    expect(root(scene).data).toEqual(PIE);
    expect(rootPose(scene)).toMatchObject({ width: 600, height: 300 });
    expect(root(scene).theme).toBe(DARK);
    const want = plotSpecs(PIE, { id: plotRootsIn(scene)[0]!, box: { x: 0, y: 0, width: 600, height: 300 }, theme: DARK, measure });
    for (const spec of want.slice(1)) expect(scene.get(spec.id as never)?.pose).toEqual(spec.pose);
  });

  it('redraws marks an undo made while no view showed the scene', () => {
    const scene = createPlotScene(PIE, { width: 400, height: 300, measure });
    const first = render(<PlotView scene={scene} width={400} height={300} measure={measure} />);
    commit(scene, { ...PIE, title: 'Animals' }, 'Edit title');
    first.unmount();
    render(<PlotView scene={scene} width={600} height={300} measure={measure} />).unmount();
    // Puts back marks drawn at 400 wide while no view is mounted.
    scene.history.undo();
    render(<PlotView scene={scene} width={600} height={300} measure={measure} />);
    const want = plotSpecs(PIE, { id: plotRootsIn(scene)[0]!, box: { x: 0, y: 0, width: 600, height: 300 }, measure });
    expect(rootPose(scene)).toMatchObject({ width: 600, height: 300 });
    for (const spec of want.slice(1)) expect(scene.get(spec.id as never)?.pose).toEqual(spec.pose);
  });
});
