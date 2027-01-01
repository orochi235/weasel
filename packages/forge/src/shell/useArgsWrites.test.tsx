/**
 * A CSF story's `useArgs` keeping a value in its frame right after writes to the same arg: whether it stands is settled by
 * how many of those writes the trial's config includes, in the workshop document and across a frame's port.
 */
import { createMemoryAdapter, Lab } from '@weasel-js/labkit';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { flushSync } from 'react-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadCsfModule } from '../csf/loadCsfModule';
import { useArgs } from '../csf/shims/preview-api';
import { startFrame } from '../frame/FrameController';
import type { IndexEntry, LoadedStory } from '../story/types';
import { connectFrame, installResizeObserver } from './labHarness';
import { useStoryRegistry } from './useStoryRegistry';

installResizeObserver();

const entry: IndexEntry = { id: 'ui-held--a', title: 'ui/Held', name: 'A', exportName: 'A', file: '/h.stories.tsx' };
const isolated: IndexEntry = { ...entry, isolate: 'uses 100vh' };

type Update = ReturnType<typeof useArgs>[1];
let update: Update;
let renders = 0;

const held = () => 'held';
const shown = () => screen.getByTestId('v').textContent;

const module = {
  default: { title: 'ui/Held', args: { v: '0' } },
  A: {
    render: function Held() {
      const [args, updateArgs] = useArgs();
      update = updateArgs;
      renders += 1;
      return <output data-testid="v">{args.v === held ? 'held' : String(args.v)}</output>;
    },
  },
};

const options = { frameUrl: '/frame.html', importers: { [entry.file]: () => Promise.resolve(module) } };

function Workshop({ of, storage }: { of: IndexEntry; storage: ReturnType<typeof createMemoryAdapter> }) {
  const registry = useStoryRegistry([of], options);
  return <Lab instruments={registry.instruments} opening={[of.id]} storage={storage} storageKey="use-args-writes" />;
}

const control = () => screen.findByLabelText('V', {}, { timeout: 15_000 });
const closers: (() => void)[] = [];

async function inDocument() {
  renderWithIcons(<Workshop of={entry} storage={createMemoryAdapter()} />);
  await control();
}

/** The workshop with the story's real frame on the other end of the port, in this document. */
async function inFrame() {
  const [story] = loadCsfModule(module, entry.title) as [LoadedStory];
  renderWithIcons(<Workshop of={isolated} storage={createMemoryAdapter()} />);
  const iframe = await waitFor(() => {
    const found = document.querySelector<HTMLIFrameElement>('iframe.fg-frame-view');
    expect(found).not.toBeNull();
    return found!;
  });
  const { frame } = connectFrame(iframe);
  const container = document.body.appendChild(document.createElement('div'));
  let stop = () => {};
  act(() => {
    stop = startFrame({ story, channel: frame, container });
  });
  closers.push(() => {
    act(stop);
    container.remove();
    frame.close();
  });
  await control();
  await screen.findByTestId('v');
}

const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));

/** Every value at once, before the host answers any. */
async function together(values: readonly unknown[]) {
  await act(async () => {
    for (const v of values) update({ v });
    await settle();
  });
}

/** Every value before the host answers any, each answer committing alone: under `act` they would commit as one. */
async function answeredApart(values: readonly unknown[]) {
  env.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    for (const v of values) flushSync(() => update({ v }));
    await settle();
  } finally {
    env.IS_REACT_ACT_ENVIRONMENT = true;
  }
}

async function panelEdit(value: string) {
  const field = await control();
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
  await act(settle);
}

beforeEach(() => {
  renders = 0;
});
afterEach(() => {
  for (const close of closers.splice(0)) close();
  cleanup();
});

describe.each([['the workshop document', inDocument], ['a frame', inFrame]])('in %s', (_host, open) => {
  describe.each([['together', together], ['one at a time', answeredApart]])('with writes answered %s', (_way, write) => {
    it('keeps a function written after a value the config already held once before', async () => {
      await open();
      await write(['2', '1', '2', held]);
      expect(shown()).toBe('held');
    });

    it('gives a function up to a panel edit to a value written before the last one', async () => {
      await open();
      await write(['2', '1', held]);
      expect(shown()).toBe('held');
      await panelEdit('2');
      expect(shown()).toBe('2');
    });

    it('gives one up to a panel edit after writes that end where the config began', async () => {
      await open();
      await write(['2', '0', held]);
      expect(shown()).toBe('held');
      await panelEdit('2');
      expect(shown()).toBe('2');
      await panelEdit('0');
      expect(shown()).toBe('0');
    });

    it('drops a function for a value written after it, one the config holds included', async () => {
      await open();
      await write([held, '0']);
      expect(shown()).toBe('0');
      await write(['3', held, '3']);
      expect(shown()).toBe('3');
    });
  });

  it('does not render the story again for a write that changes nothing', async () => {
    await open();
    const before = renders;
    await together(['0', '0']);
    expect(renders).toBe(before);
    await together([held]);
    await panelEdit('4');
    expect(shown()).toBe('4');
  });
});
