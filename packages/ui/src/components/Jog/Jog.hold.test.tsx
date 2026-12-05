import { vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { describeHold, unlessDisabled } from '../Disabled/testing/holdCases.fixtures';
import { Jog } from './Jog';

// Its step and play buttons are actions, held as disabled for the Jog's reason even when it is read-only; its scrubber
// is a slider, held as one.
describeHold('Jog', (mount, own) => {
  const onStep = vi.fn();
  const onPlayingChange = vi.fn();
  const onSeek = vi.fn();
  mount(<Jog index={2} count={24} playing={false} onStep={onStep} onPlayingChange={onPlayingChange} onSeek={onSeek} {...own} />);
  const buttons = () => screen.getAllByRole('button');
  const scrubber = () => screen.getByRole('slider');
  const press = (name: string) => () => unlessDisabled(screen.getByRole('button', { name }), (el) => fireEvent.click(el));
  return {
    targets: () => [...buttons(), scrubber()],
    described: () => [scrubber()],
    paths: {
      'previous button': press('Previous step'),
      'play button': press('Play'),
      'next button': press('Next step'),
      'scrubber key': () => fireEvent.keyDown(scrubber(), { key: 'ArrowRight' }),
    },
    changed: () => onStep.mock.calls.length + onPlayingChange.mock.calls.length + onSeek.mock.calls.length > 0,
  };
}, { ariaHeld: false });
