/** `EffectEditor` over the real `DiagramView`: what its one view keeps from look to look. */
import { act, cleanup, fireEvent } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EffectEditor, type EffectEditorApi, type EffectEditorProps } from './EffectEditor';
import type { EditorLook } from './editorMapping';
import { io, w } from './skipFixture';
import type { EffectDoc } from './types';

afterEach(cleanup);

const DOC: EffectDoc = {
  pipeline: {
    stages: ['a', 'b', 'c'].map((id) => io(id)),
    wires: [{ id: 'w1', ...w(['a', 'out'], ['b', 'in']) }, { id: 'w2', ...w(['b', 'out'], ['c', 'in']) }],
    clusters: [{ id: 'g', label: 'G', members: ['b'] }, { id: 'bare', members: ['c'] }],
  },
  places: {},
};

function mount(look: EditorLook = 'nodeGraph', extra: Partial<EffectEditorProps> = {}) {
  const onChange = vi.fn();
  const onSelect = vi.fn();
  const api = createRef<EffectEditorApi>();
  const editor = (l: EditorLook) => (
    <EffectEditor ref={api} doc={DOC} onChange={onChange} onSelect={onSelect} width={900} height={400} {...extra as object} look={l} />
  );
  const { container, rerender } = render(editor(look));
  const canvas = container.querySelector('canvas')!;
  const point = (type: string, x: number, y: number) => canvas.dispatchEvent(
    new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0, buttons: type === 'pointerup' ? 0 : 1 }),
  );
  const center = (id: string) => {
    const r = api.current!.rectOf(id)!;
    return [r.x + r.width / 2, r.y + r.height / 2] as const;
  };
  return {
    onChange, onSelect, api, container,
    to: (l: EditorLook) => act(async () => { rerender(editor(l)); }),
    click: (id: string) => act(async () => { point('pointerdown', ...center(id)); point('pointerup', ...center(id)); }),
    drag: (id: string, dx: number, dy: number) => act(async () => {
      const [x, y] = center(id);
      point('pointerdown', x, y);
      for (let i = 1; i <= 5; i++) point('pointermove', x + (dx * i) / 5, y + (dy * i) / 5);
      point('pointerup', x + dx, y + dy);
    }),
    pressDelete: () => act(async () => {
      for (const type of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(type, { key: 'Delete', code: 'Delete', bubbles: true, cancelable: true }));
    }),
  };
}

describe('EffectEditor from look to look', () => {
  it('keeps the canvas\'s own pick, and Delete still takes it', async () => {
    const { click, to, onSelect, onChange, pressDelete } = mount();
    await click('a');
    for (const look of ['rack', 'lanes', 'nodeGraph', 'rack'] as const) await to(look);
    expect(onSelect.mock.calls).toEqual([['a', ['a']]]);
    await pressDelete();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect((onChange.mock.calls[0]![0] as EffectDoc).pipeline.stages.map((s) => s.id)).toEqual(['b', 'c']);
  });

  it.each(['g', 'bare'])('keeps the name being typed for cluster %s in the same field', async (id) => {
    const { api, container, to, onChange } = mount();
    act(() => api.current!.renameCluster(id));
    const field = container.querySelector('input')!;
    fireEvent.change(field, { target: { value: 'Drafted' } });
    for (const look of ['rack', 'lanes', 'nodeGraph'] as const) {
      await to(look);
      expect(container.querySelector('input')).toBe(field);
      expect(field.value).toBe('Drafted');
      expect(document.activeElement).toBe(field);
    }
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: 'Enter' });
    expect((onChange.mock.calls[0]![0] as EffectDoc).pipeline.clusters!.find((g) => g.id === id)!.label).toBe('Drafted');
  });

  it('opens each look fitted, as one mounted in it does', async () => {
    const boxes = ({ api }: { api: { current: EffectEditorApi | null } }) => ['a', 'b', 'c'].map((id) => api.current!.rectOf(id));
    const want = new Map((['nodeGraph', 'rack', 'lanes'] as const).map((look) => {
      const got = boxes(mount(look));
      cleanup();
      return [look, got];
    }));
    const one = mount();
    for (const look of ['rack', 'lanes', 'nodeGraph'] as const) {
      act(() => { one.container.querySelector('canvas')!.dispatchEvent(new WheelEvent('wheel', { deltaX: 40, deltaY: 30, bubbles: true, cancelable: true })); });
      await one.to(look);
      expect(boxes(one)).toEqual(want.get(look));
    }
  });

  it('drags a stage as the look it is in does', async () => {
    const { drag, to, onChange } = mount();
    const labels = () => onChange.mock.calls.map((c) => c[1]);
    await to('rack');
    await drag('a', 330, 0);
    expect(labels()).toEqual(['Reorder']);
    await to('nodeGraph');
    await drag('a', 0, 90);
    expect(labels()).toEqual(['Reorder', 'Move']);
  });
});
