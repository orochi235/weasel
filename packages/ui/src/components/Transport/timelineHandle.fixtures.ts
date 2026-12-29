import { vi } from 'vitest';
import { createHostedAnimator, type TimelineHandle, type Track } from '@weasel-js/animator';

export function fakeHandle(
  { duration = 1000, loop = false, time = 0, scale = 1, playing = false }: {
    duration?: number;
    loop?: boolean | number;
    time?: number;
    scale?: number;
    playing?: boolean;
  } = {},
  over: Partial<TimelineHandle> = {},
): TimelineHandle & { live: Track[] } {
  const live: Track[] = [
    { kind: 'sampled', label: 'x', keys: [{ t: 0, value: 0 }, { t: 500, value: 10 }], onTick: () => {} },
  ];
  const { animator } = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
  const handle = animator.timeline({ tracks: live, duration, loop, autoplay: false });
  if (time !== 0) handle.seek(time);
  if (scale !== 1) handle.setTimeScale(scale);
  if (playing) handle.resume();
  return {
    ...handle,
    live,
    cancel: vi.fn(handle.cancel),
    pause: vi.fn(handle.pause),
    resume: vi.fn(handle.resume),
    setTimeScale: vi.fn(handle.setTimeScale),
    seek: vi.fn(handle.seek),
    edit: vi.fn(handle.edit),
    setLoop: vi.fn(handle.setLoop),
    ...over,
  };
}
