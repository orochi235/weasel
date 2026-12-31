import { act, waitFor } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { createMemoryAdapter } from '@weasel-js/storage';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useState } from 'react';
import { beforeAll, expect, it, vi } from 'vitest';
import { Lab } from '../../lab/Lab';
import { useAnnotations } from '../controls/AnnotationsContext';
import type { AnnotationsApi, AnnotationTarget } from '../types';
import { calibrationInstrument } from './calibrationInstrument';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

it('gives two labs over one stored lab a picture each, and one unmounting leaves the other its own', async () => {
  const apis = new Map<string, AnnotationsApi>();
  let lab = '';
  function Grab() {
    // The lab that was opening as this mounted, whatever opens later.
    const [mine] = useState(lab);
    apis.set(mine, useAnnotations());
    return null;
  }
  const instrument = {
    ...calibrationInstrument(),
    chrome: [{ id: 'grab', region: 'status' as const, render: () => <Grab /> }],
  };
  // One instrument object and one storage: what a page that shows a stored lab twice has.
  const storage = createMemoryAdapter(new Map());
  const open = (name: string) => {
    lab = name;
    return renderSettled(
      <Lab instruments={[instrument]} storage={storage} storageKey="two-labs" />,
      { wrapper: withIcons },
    );
  };
  const trialIn = (root: HTMLElement) => root.querySelector('[data-trial-id]');
  const pictureOf = (name: string) =>
    (apis.get(name)?.targets()[0] as AnnotationTarget | undefined)?.ref.current ?? null;

  const first = await open('first');
  await waitFor(() => expect(pictureOf('first')).not.toBeNull());
  // Stored before the second opens, so both hold the same trial.
  await act(() => new Promise((r) => setTimeout(r, 400)));
  const second = await open('second');
  await waitFor(() => expect(pictureOf('second')).not.toBeNull());
  expect(trialIn(second.container)?.getAttribute('data-trial-id')).toBe(
    trialIn(first.container)?.getAttribute('data-trial-id'),
  );

  expect(first.container.contains(pictureOf('first'))).toBe(true);
  expect(second.container.contains(pictureOf('second'))).toBe(true);
  await act(async () => second.unmount());
  expect(first.container.contains(pictureOf('first'))).toBe(true);
  expect(pictureOf('first')).not.toBeNull();
});
