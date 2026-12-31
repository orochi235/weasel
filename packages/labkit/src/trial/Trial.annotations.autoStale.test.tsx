import { act, fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useEffect } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { useAnnotations } from '../annotations/controls/AnnotationsContext';
import type { AnnotationsApi } from '../annotations/types';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import type { RenderContext } from '../instrument/types';
import { Lab } from '../lab/Lab';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

type Config = { stub?: number };
type State = { at: number };

let api: AnnotationsApi | null = null;
let config: Config = {};

// Stub is auto with no resolver: the instrument works it out from its state and reports what it used.
function Routed({ ctx }: { ctx: RenderContext<State, Config> }) {
  api = useAnnotations();
  config = ctx.config;
  const stub = ctx.config.stub ?? ctx.state.at;
  const { reportAuto } = ctx;
  useEffect(() => reportAuto('stub', stub), [reportAuto, stub]);
  return (
    <button type="button" onClick={() => ctx.setState({ at: ctx.state.at + 15 })}>
      move
    </button>
  );
}

const routed = defineInstrument<State, Config>({
  name: 'Routed',
  config: f.schema({ stub: f.number(40).range(0, 160).initial(AUTO) }),
  initialState: () => ({ at: 40 }),
  render: (ctx) => <Routed ctx={ctx} />,
  annotations: {
    targets: () => [
      {
        id: 'pane',
        ref: { current: null },
        content: { width: 200, height: 100 },
        positionDependsOn: ['stub'],
      },
    ],
  },
});

describe('a mark on a lever the instrument works out and reports', () => {
  it('goes stale when the reported value moves', async () => {
    await renderSettled(<Lab instruments={[routed]} />, { wrapper: withIcons });
    const marks = (): AnnotationsApi => {
      if (!api) throw new Error('no annotations api');
      return api;
    };
    let id = '';
    act(() => {
      id = marks().add(
        { target: 'pane', kind: 'rect', frac: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 } },
        config,
      );
    });
    const made = marks().get(id);
    if (!made) throw new Error('no mark');
    expect(made.seen).toEqual({ stub: 40 });
    expect(marks().isStale(made, config)).toBe(false);
    expect(marks().paintedMarks('pane')[0]?.style.stale).toBe(false);

    fireEvent.click(screen.getByText('move'));
    expect(marks().isStale(made, config)).toBe(true);
    expect(marks().paintedMarks('pane')[0]?.style.stale).toBe(true);
  });
});
