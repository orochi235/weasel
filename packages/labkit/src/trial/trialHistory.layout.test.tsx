import type { Op } from '@weasel-js/history';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useLayoutEffect, useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import type { RenderContext } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { useTrialConfigChange } from './trialConfigChange';
import { type TrialHistorySource, useTrialHistory } from './trialHistory';

const recorded: Op[] = [];
const history: TrialHistorySource = {
  canUndo: () => recorded.length > 0,
  canRedo: () => false,
  undo: () => {},
  redo: () => {},
  subscribe: () => () => {},
  record: vi.fn((op: Op) => void recorded.push(op)),
};

type Ctx = RenderContext<Record<string, never>, { size: number }>;

function Measured({ ctx }: { ctx: Ctx }) {
  useTrialHistory(history);
  const wrote = useRef(false);
  useLayoutEffect(() => {
    if (wrote.current) return;
    wrote.current = true;
    ctx.setConfig('size', 40);
  });
  return null;
}

const measured = defineInstrument({
  name: 'Measured',
  config: f.schema({ size: f.number(20) }),
  initialState: () => ({}),
  undo: {},
  render: (ctx) => <Measured ctx={ctx} />,
});

function Writer({ ctx }: { ctx: Ctx }) {
  const wrote = useRef(false);
  useLayoutEffect(() => {
    if (wrote.current) return;
    wrote.current = true;
    ctx.setConfig('size', 40);
  });
  return null;
}

function Parent({ ctx }: { ctx: Ctx }) {
  useTrialHistory(history);
  return <Writer ctx={ctx} />;
}

const parent = defineInstrument({
  name: 'Parent',
  config: f.schema({ size: f.number(20) }),
  initialState: () => ({}),
  undo: {},
  render: (ctx) => <Parent ctx={ctx} />,
});

describe('useTrialHistory', () => {
  it('records a settings write the body makes in its first layout effect onto the history it hands over', async () => {
    await renderSettled(<Lab instruments={[measured]} />, { wrapper: withIcons });
    expect(history.record).toHaveBeenCalledTimes(1);
  });

  it('records a settings write a child makes in its first layout effect onto the history its parent hands over', async () => {
    vi.mocked(history.record).mockClear();
    await renderSettled(<Lab instruments={[parent]} />, { wrapper: withIcons });
    expect(history.record).toHaveBeenCalledTimes(1);
  });
});

const heard: number[] = [];

function Derived({ ctx }: { ctx: Ctx }) {
  useTrialConfigChange<{ size: number }>((config) => void heard.push(config.size));
  const wrote = useRef(false);
  useLayoutEffect(() => {
    if (wrote.current) return;
    wrote.current = true;
    ctx.setConfig('size', 30);
  });
  return null;
}

const derived = defineInstrument({
  name: 'Derived',
  config: f.schema({ size: f.number(20) }),
  initialState: () => ({}),
  render: (ctx) => <Derived ctx={ctx} />,
});

describe('useTrialConfigChange', () => {
  it('runs for a setting the body writes in its first layout effect', async () => {
    await renderSettled(<Lab instruments={[derived]} />, { wrapper: withIcons });
    expect(heard).toEqual([30]);
  });
});
