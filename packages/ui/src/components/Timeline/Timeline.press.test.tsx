import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import type { Track } from '@weasel-js/animator';
import { renderWithIcons } from '../../testing/withIcons';
import { Timeline } from './Timeline';

beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 500, bottom: 20, width: 500, height: 20, toJSON: () => {} } as DOMRect;
  };
});

afterEach(() => vi.restoreAllMocks());

const tracks = (): Track[] => ([
  { kind: 'sampled', label: 'x', keys: [{ t: 0, value: 0 }, { t: 500, value: 10 }], onTick: () => {} },
] as Track[]);

const base = { duration: 1000, playhead: 0, onSeek: () => {} };

describe('Timeline keyboard edits held by a press on the lanes', () => {
  it('lets a key delete once a drag ends by the window losing focus', () => {
    const onChange = vi.fn();
    renderWithIcons(<Timeline {...base} tracks={tracks()} onChange={onChange} />);
    const key = screen.getAllByTestId('timeline-key')[1]!;
    fireEvent.pointerDown(key, { clientX: 250, clientY: 10, button: 0, buttons: 1 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 10, buttons: 1 });
    fireEvent.blur(window);
    fireEvent.keyDown(key, { key: 'Delete' });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('holds keyboard edits through a drag started with a pen\'s eraser', () => {
    const onChange = vi.fn();
    renderWithIcons(<Timeline {...base} tracks={tracks()} onChange={onChange} />);
    const key = screen.getAllByTestId('timeline-key')[1]!;
    fireEvent.pointerDown(key, { clientX: 250, clientY: 10, button: 5, pointerType: 'pen' });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 10, pointerType: 'pen' });
    fireEvent.keyDown(key, { key: 'Delete' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('removes every listener a press added once the timeline unmounts before its release', () => {
    const { unmount } = renderWithIcons(<Timeline {...base} tracks={tracks()} onChange={() => {}} />);
    const live = new Set<string>();
    const name = (target: object, type: string, fn: unknown, opts: unknown): string =>
      `${target === window ? 'window' : 'document'}:${type}:${String(typeof opts === 'boolean' ? opts : Boolean((opts as { capture?: boolean } | undefined)?.capture))}:${fnId(fn)}`;
    for (const target of [window, document] as EventTarget[]) {
      const add = target.addEventListener.bind(target);
      const remove = target.removeEventListener.bind(target);
      vi.spyOn(target, 'addEventListener').mockImplementation((type, fn, opts) => { live.add(name(target, type, fn, opts)); add(type, fn, opts); });
      vi.spyOn(target, 'removeEventListener').mockImplementation((type, fn, opts) => { live.delete(name(target, type, fn, opts)); remove(type, fn, opts); });
    }
    fireEvent.pointerDown(screen.getByTestId('timeline-lane-track'), { clientX: 100, clientY: 10, button: 0 });
    expect(live.size).toBeGreaterThan(0);
    unmount();
    expect([...live]).toEqual([]);
  });
});

const ids = new WeakMap<object, number>();
let nextId = 0;
const fnId = (fn: unknown): number => {
  const key = fn as object;
  if (!ids.has(key)) ids.set(key, nextId++);
  return ids.get(key)!;
};

describe('Timeline inside another timeline\'s key editor', () => {
  it('deletes no outer key for a Delete on a read-only inner timeline\'s key', () => {
    const onChange = vi.fn();
    renderWithIcons(
      <Timeline
        {...base} tracks={tracks()} onChange={onChange} selection={{ trackPath: [0], keyIndex: 1 }}
        renderKeyEditor={() => (
          <div data-testid="inner">
            <Timeline {...base} readOnly tracks={tracks()} onChange={() => {}} />
          </div>
        )}
      />,
    );
    const innerKey = within(screen.getByTestId('inner')).getAllByTestId('timeline-key')[0]!;
    fireEvent.keyDown(innerKey, { key: 'Delete' });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Timeline label', () => {
  it('draws a label of 0', () => {
    renderWithIcons(<Timeline {...base} tracks={tracks()} onChange={() => {}} label={0} />);
    expect(screen.getByTestId('timeline-root').firstElementChild!.textContent).toBe('0');
  });
});
