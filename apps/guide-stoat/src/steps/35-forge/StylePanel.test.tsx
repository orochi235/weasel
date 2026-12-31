import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { WeaselProvider } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { ID, createFirstScene } from './document';
import { StylePanel } from './StylePanel';

const fields = vi.hoisted(() => ({ subjects: new Map<string, unknown>() }));
// The kit's field, standing in as a record of what each row hands it.
vi.mock('@weasel-js/ui/components/PaintField', () => ({
  PaintField: (props: { 'aria-label': string; subject?: unknown }) => {
    fields.subjects.set(props['aria-label'], props.subject);
    return null;
  },
}));

afterEach(cleanup);

it('points each paint field at the boxes it paints, so a new selection is a new subject', () => {
  const scene = createFirstScene();
  const panel = (current: readonly NodeId[]) => (
    <WeaselProvider><StylePanel scene={scene} selection={{ current }} /></WeaselProvider>
  );
  const view = render(panel([ID.done]));
  const done = { ...Object.fromEntries(fields.subjects) };
  view.rerender(panel([ID.start]));
  const start = { ...Object.fromEntries(fields.subjects) };
  view.rerender(panel([ID.done]));
  expect(done.Fill).toBeDefined();
  expect(start.Fill).not.toEqual(done.Fill);
  expect(start.Stroke).not.toEqual(done.Stroke);
  expect(fields.subjects.get('Fill')).toEqual(done.Fill);
});
