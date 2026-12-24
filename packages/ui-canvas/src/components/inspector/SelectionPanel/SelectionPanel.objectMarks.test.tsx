import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createScene, type NodePropertiesEntry, type NodeRoutingEntry } from '@weasel-js/core';
import type { PrefLeaf } from '@weasel-js/prefs';
import { SelectionPanel } from './SelectionPanel';

afterEach(cleanup);

const num = (name: string, extra: Record<string, unknown> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;
const routing: NodeRoutingEntry[] = [{ name: 'thing', matches: () => true }];

describe('SelectionPanel marks on an object leaf\'s paired fields', () => {
  it('marks a pair whose first field draws nothing on the row its second draws', () => {
    const scene = createScene<unknown, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
    scene.add({ id: asNodeId('n'), kind: 'mark', layer: 'default', pose: {}, data: { o: { a: 1, b: 2 } } });
    const o = { kind: 'object', name: 'O', description: '', default: {}, block: true, children: { a: num('A', { pair: { with: 'data.o.b' } }), b: num('B') } } as PrefLeaf;
    const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: { name: 'K', members: { 'data.o': o } } }];
    const onMark = vi.fn();
    const view = (marked: readonly string[]) => (
      <SelectionPanel scene={scene} selection={{ current: [asNodeId('n')] }} properties={properties} routing={routing}
        renderers={{ 'data.o.a': () => null }} marked={marked} onMark={onMark} />
    );
    const { container, rerender } = render(view(['data.o.b']));
    const selected = () => [...container.querySelectorAll('[data-pref-path][data-selected]')].map((el) => el.getAttribute('data-pref-path'));
    expect(selected()).toEqual(['data.o.a']);
    // A press on the one marked row reports nothing, so it is pressed unmarked.
    rerender(view([]));
    fireEvent.pointerDown(container.querySelector('[data-pref-path="data.o.a"]')!);
    const [path] = onMark.mock.calls.at(-1)!;
    rerender(view([path as string]));
    expect(selected()).toEqual(['data.o.a']);
  });
});

describe("SelectionPanel keeps an object leaf's paired row mounted", () => {
  it('keeps the focused second field of a pair when its first field starts drawing again', () => {
    const scene = createScene<unknown, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
    scene.add({ id: asNodeId('n'), kind: 'mark', layer: 'default', pose: {}, data: { o: { a: 1, b: 2 } } });
    const o = { kind: 'object', name: 'O', description: '', default: {}, block: true, children: { a: num('A', { pair: { with: 'data.o.b' } }), b: num('B') } } as PrefLeaf;
    const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: { name: 'K', members: { 'data.o': o } } }];
    const view = (first: boolean) => (
      <SelectionPanel scene={scene} selection={{ current: [asNodeId('n')] }} properties={properties} routing={routing}
        renderers={{ 'data.o.a': () => (first ? <span>first</span> : null) }} />
    );
    const { rerender } = render(view(false));
    const field = screen.getByLabelText('B');
    field.focus();
    rerender(view(true));
    expect(screen.getByText('first')).toBeInTheDocument();
    expect(screen.getByLabelText('B')).toBe(field);
    expect(document.activeElement).toBe(field);
  });
});

describe("SelectionPanel marks on a union's fields", () => {
  const gradient = {
    kind: 'union', name: 'Gradient', description: '', default: { type: 'linear', angle: 0 }, tag: 'type', block: true,
    variants: {
      linear: { kind: 'object', name: 'Linear', description: '', default: { angle: 0 }, children: { angle: num('Angle') } },
      radial: { kind: 'object', name: 'Radial', description: '', default: { radius: 0 }, children: { radius: num('Radius') } },
    },
  } as unknown as PrefLeaf;
  const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: { name: 'K', members: { 'data.gradient': gradient } } }];

  const selectedFor = (held: readonly unknown[]): Array<string | null> => {
    const scene = createScene<unknown, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
    held.forEach((g, i) => {
      scene.add({ id: asNodeId(`n${i}`), kind: 'mark', layer: 'default', pose: {}, data: { gradient: g } });
    });
    const { container } = render(
      <SelectionPanel scene={scene} selection={{ current: held.map((_, i) => asNodeId(`n${i}`)) }} properties={properties} routing={routing}
        marked={['data.gradient.angle']} />,
    );
    return [...container.querySelectorAll('[data-pref-path][data-selected]')].map((el) => el.getAttribute('data-pref-path'));
  };

  it("marks a field of the variant a uniform selection draws, and the union where the targets' variants differ", () => {
    expect(selectedFor([{ type: 'linear', angle: 10 }, { type: 'linear', angle: 20 }])).toEqual(['data.gradient.angle']);
    cleanup();
    expect(selectedFor([{ type: 'linear', angle: 10 }, { type: 'radial', radius: 2 }])).toEqual(['data.gradient']);
  });
});

describe("SelectionPanel marks on an alias of an object leaf", () => {
  const style = { kind: 'object', name: 'Style', description: '', default: {}, children: { size: num('Size'), width: num('Width') } } as PrefLeaf;
  const look = { kind: 'alias', name: 'Look', description: '', default: undefined, of: 'data.style' } as PrefLeaf;
  const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: { name: 'K', members: {
    one: { name: 'One', as: 'tab', members: { 'data.style': style } },
    two: { name: 'Two', as: 'tab', members: { look } },
  } } }];

  it("opens the tab holding the alias for a mark on the alias's field", () => {
    const scene = createScene<unknown, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
    scene.add({ id: asNodeId('n'), kind: 'mark', layer: 'default', pose: {}, data: { style: { size: 1, width: 2 } } });
    render(<SelectionPanel scene={scene} selection={{ current: [asNodeId('n')] }} properties={properties} routing={routing} marked={['look.size']} />);
    expect(screen.getByRole('tab', { name: 'Two' })).toHaveAttribute('aria-selected', 'true');
  });

  it("reports and marks the alias's field under the alias's key, and the target's under its own", () => {
    const scene = createScene<unknown, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
    scene.add({ id: asNodeId('n'), kind: 'mark', layer: 'default', pose: {}, data: { style: { size: 1, width: 2 } } });
    const onMark = vi.fn();
    const view = (marked: readonly string[]) => (
      <SelectionPanel scene={scene} selection={{ current: [asNodeId('n')] }} properties={properties} routing={routing} marked={marked} onMark={onMark} />
    );
    const { container, rerender } = render(view(['look.size']));
    const selected = () => [...container.querySelectorAll('[data-pref-path][data-selected]:not([role="tab"])')].map((el) => el.getAttribute('data-pref-path'));
    fireEvent.pointerDown(screen.getByText('Width'));
    expect(onMark.mock.calls.at(-1)![0]).toBe('look.width');
    rerender(view(['look.width']));
    expect(selected()).toEqual(['look.width']);
    rerender(view(['data.style.width']));
    expect(screen.getByRole('tab', { name: 'One' })).toHaveAttribute('aria-selected', 'true');
    expect(selected()).toEqual(['data.style.width']);
  });
});

describe('SelectionPanel marks a leaf its renderer draws as nothing', () => {
  const o = { kind: 'object', name: 'O', description: '', default: {}, block: true, children: { a: num('A'), b: num('B') } } as PrefLeaf;
  const members = {
    one: { name: 'One', as: 'tab', members: { 'data.x': num('X'), 'data.p': num('P', { pair: { with: 'data.q' } }), 'data.q': num('Q') } },
    two: { name: 'Two', as: 'tab', members: { 'data.y': num('Y'), 'data.o': o } },
  } as const;
  const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: { name: 'K', members: members as never } }];

  function marks(marked: readonly string[], renderers: Record<string, () => null>) {
    const scene = createScene<unknown, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
    scene.add({ id: asNodeId('n'), kind: 'mark', layer: 'default', pose: {}, data: { o: { a: 1, b: 2 } } });
    const { container } = render(
      <SelectionPanel scene={scene} selection={{ current: [asNodeId('n')] }} properties={properties} routing={routing} renderers={renderers} marked={marked} />,
    );
    const selected = [...container.querySelectorAll('[data-pref-path][data-selected]')].map((el) => el.getAttribute('data-pref-path'));
    const tab = screen.getByRole('tab', { selected: true }).textContent;
    cleanup();
    return [...selected, `tab:${tab}`];
  }

  it('marks nothing for a lone leaf drawn as nothing, and opens no tab for it', () => {
    expect(marks(['data.y'], {})).toEqual(['data.y', 'tab:Two']);
    expect(marks(['data.y'], { 'data.y': () => null })).not.toContain('data.y');
    expect(marks(['data.y'], { 'data.y': () => null })).toContain('tab:One');
  });

  it("keeps a pair's row marked under its first path while either of its leaves draws", () => {
    expect(marks(['data.q'], { 'data.p': () => null })).toContain('data.p');
    expect(marks(['data.p'], { 'data.q': () => null })).toContain('data.p');
    expect(marks(['data.p'], { 'data.p': () => null, 'data.q': () => null })).not.toContain('data.p');
  });

  it("marks an object's row for a field drawn as nothing", () => {
    expect(marks(['data.o.a'], { 'data.o.a': () => null })).toContain('data.o');
  });

  it('leads with an earlier mark that draws when the last draws nothing', () => {
    const selected = marks(['data.x', 'data.y'], { 'data.y': () => null });
    expect(selected).toContain('data.x');
    expect(selected).not.toContain('data.y');
    expect(selected).toContain('tab:One');
  });
});
