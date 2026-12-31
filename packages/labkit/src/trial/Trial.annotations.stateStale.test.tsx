import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { beforeAll, expect, it, vi } from 'vitest';
import { useAnnotations } from '../annotations/controls/AnnotationsContext';
import type { AnnotationsApi } from '../annotations/types';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import type { RenderContext } from '../instrument/types';
import { Lab } from '../lab/Lab';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

type State = { box: { x: number; y: number }; hovered: boolean };

let api: AnnotationsApi | null = null;

function Boxed({ ctx }: { ctx: RenderContext<State, Record<string, never>> }) {
  api = useAnnotations();
  const { x, y } = ctx.state.box;
  return (
    <>
      <button type="button" onClick={() => ctx.setState({ ...ctx.state, box: { x, y: y - 15 } })}>
        up
      </button>
      <button type="button" onClick={() => ctx.setState({ ...ctx.state, box: { x, y: y + 15 } })}>
        down
      </button>
      <button type="button" onClick={() => ctx.setState({ ...ctx.state, hovered: true })}>
        hover
      </button>
    </>
  );
}

const boxed = defineInstrument<State, Record<string, never>>({
  name: 'Boxed',
  config: f.schema({}),
  initialState: () => ({ box: { x: 10, y: 60 }, hovered: false }),
  render: (ctx) => <Boxed ctx={ctx} />,
  annotations: {
    targets: (state) => [
      {
        id: 'pane',
        ref: { current: null },
        content: { width: 200, height: 100 },
        positionValues: { box: state.box },
      },
    ],
  },
});

it('makes a mark stale when a value its target draws from changes, and fresh when it comes back', async () => {
  await renderSettled(<Lab instruments={[boxed]} />, { wrapper: withIcons });
  const marks = (): AnnotationsApi => {
    if (!api) throw new Error('no annotations api');
    return api;
  };
  let id = '';
  act(() => {
    id = marks().add(
      { target: 'pane', kind: 'rect', frac: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 } },
      {},
    );
  });
  const trial = screen.getByLabelText('Trial Boxed');
  const stale = () => {
    const mark = marks().get(id);
    if (!mark) throw new Error('no mark');
    return {
      store: marks().isStale(mark, {}),
      drawn: marks().paintedMarks('pane')[0]?.style.stale,
      listed: within(trial).queryByText('stale') !== null,
    };
  };
  const all = (v: boolean) => ({ store: v, drawn: v, listed: v });
  expect(stale()).toEqual(all(false));
  fireEvent.click(screen.getByText('hover'));
  expect(stale()).toEqual(all(false));
  fireEvent.click(screen.getByText('up'));
  expect(stale()).toEqual(all(true));
  fireEvent.click(screen.getByText('down'));
  expect(stale()).toEqual(all(false));
});
