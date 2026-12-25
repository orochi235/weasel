import { createClock } from '@weasel-js/clock';
import { HeldClock } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { act, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { expect, it, vi } from 'vitest';
import { meta, story } from '../../story/define';
import { loadNativeModule } from '../../story/native';
import { clockSpecOf } from '../../timeline/clockSpec';
import { useTimeline } from '../../timeline/context';
import type { LoadedStory } from '../../story/types';
import { StoryCopy } from './LiveCopies';

const [fragile] = loadNativeModule(
  {
    default: meta({ title: 'Test/Fragile' }),
    Fragile: story({
      config: f.schema({ size: f.number(1) }),
      render: ({ config, globals }) => {
        if (config.size === 99 || globals.theme === 'broken') throw new Error('cannot draw this');
        return <output data-testid="drawn">{`${config.size} ${String(globals.theme)}`}</output>;
      },
    }),
  },
  'Test/Fragile',
);

const bodyOf = (story: LoadedStory) => ({
  story,
  config: { size: 1 },
  setConfig: () => {},
  state: null,
  setState: () => {},
  decorators: [],
});
const body = bodyOf(fragile!);

it('retries a caught render once its copy is compared against args or globals it can draw', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const copy = (args: Record<string, unknown>, theme: string) => (
    <StoryCopy body={body} clock={null} globals={{ theme }} args={args} />
  );
  const { rerender } = render(copy({ size: 99 }, 'paper'));
  expect(screen.queryByTestId('drawn')).toBeNull();
  rerender(copy({ size: 2 }, 'paper'));
  expect(screen.getByTestId('drawn').textContent).toBe('2 paper');
  rerender(copy({ size: 2 }, 'broken'));
  expect(screen.queryByTestId('drawn')).toBeNull();
  rerender(copy({ size: 2 }, 'ocean'));
  expect(screen.getByTestId('drawn').textContent).toBe('2 ocean');
  vi.restoreAllMocks();
});

it('keeps a copy’s render throw in its own boundary, away from an onError meant for the trial', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const onError = vi.fn();
  const slipped = { ...body, onError } as typeof body;
  render(<StoryCopy body={slipped} clock={null} globals={{ theme: 'broken' }} args={{}} />);
  expect(screen.queryByTestId('drawn')).toBeNull();
  expect(onError).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

/** Moves its clock every way there is on mounting, and drops its span on leaving. */
function Driver({ name }: { name: string }) {
  const { time, seek, play, setRate, setLoop, setSpan } = useTimeline();
  useEffect(() => {
    setSpan({ duration: 4000 });
    setLoop(false);
    setRate(2);
    seek(700);
    play();
    return () => setSpan(null);
  }, [seek, play, setRate, setLoop, setSpan]);
  return <output aria-label={name}>{time}</output>;
}

it("leaves the trial's clock alone while following it, and lets a clock held inside the copy move", () => {
  const [driven] = loadNativeModule(
    {
      default: meta({ title: 'Test/Driven' }),
      Driven: story({
        timeline: { duration: 1000 },
        render: () => (
          <>
            <Driver name="story" />
            <HeldClock spec={{ duration: 5000 }} at={100}>
              <Driver name="held" />
            </HeldClock>
          </>
        ),
      }),
    },
    'Test/Driven',
  );
  const handle = createClock(clockSpecOf({ duration: 1000 }));
  const { clock } = handle;
  clock.rate = 0;
  handle.override({ duration: 2000 });
  const stands = () => [clock.elapsed, clock.rate, clock.speed, clock.loop, clock.duration];
  const before = stands();
  const { unmount } = render(<StoryCopy body={bodyOf(driven!)} clock={handle} globals={{}} args={{}} />);
  expect(stands()).toEqual(before);
  expect(screen.getByLabelText('held').textContent).toBe('700');
  act(() => clock.seek(300));
  expect(screen.getByLabelText('story').textContent).toBe('300');
  unmount();
  expect(clock.duration).toBe(2000);
});
