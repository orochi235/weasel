import { defaultConfigOf } from '@weasel-js/labkit';
import { act, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { startFrame } from '../frame/FrameController';
import { IndexEnvContext, IndexStory } from '../frame/index/IndexPage';
import { openChannel } from '../protocol/channel';
import type { FromFrame, ToFrame } from '../protocol/messages';
import { documentInstrument } from '../shell/documentInstrument';
import { installResizeObserver } from '../shell/labHarness';
import { StoryTrial } from '../shell/StoryTrial';
import { runStory } from '../test/runStory';
import { meta, story } from './define';
import { loadNativeModule } from './native';
import type { LoadedStory } from './types';

installResizeObserver();

const mod = {
  default: meta({ title: 'ui/Probe' }),
  Stateless: story({ render: ({ state }) => <output>{String(state)}</output> }),
  Unset: story({
    initialState: (): { n: number } | undefined => undefined,
    render: ({ state }) => <output>{String(state)}</output>,
  }),
};
const stories = loadNativeModule(mod, 'ui/Probe');

function Trial({ loaded }: { loaded: LoadedStory }) {
  const entry = { id: loaded.id, title: loaded.title, name: loaded.name, exportName: loaded.exportName, file: '/p.stories.tsx' };
  const instrument = documentInstrument({ entry, loaded: { kind: 'story', story: loaded }, setup: {} });
  const [state, setState] = useState<unknown>(() => instrument.initialState(defaultConfigOf(instrument)));
  return <StoryTrial story={loaded} setup={{}} ctx={{ config: {}, state, setConfig: () => {}, setState }} />;
}

describe.each([['Stateless', null], ['Unset', undefined]])('the state %s opens on', (exportName, expected) => {
  const loaded = stories.find((s) => s.exportName === exportName)!;

  it('is the same in a document trial, an index specimen, and a story test', async () => {
    const trial = render(<Trial loaded={loaded} />);
    expect(screen.getByRole('status').textContent).toBe(String(expected));
    trial.unmount();

    const env = { title: 'ui/Probe', stories, descriptions: {}, globals: {}, decorators: [], open: () => {}, onError: () => {} };
    const specimen = render(<IndexEnvContext.Provider value={env}><IndexStory story={loaded} /></IndexEnvContext.Provider>);
    expect((await screen.findByRole('status')).textContent).toBe(String(expected));
    specimen.unmount();

    await runStory(mod, exportName, '/p.stories.tsx', 'ui/Probe', {
      check: (host) => expect(host.querySelector('output')?.textContent).toBe(String(expected)),
    });
  });

  it('is the same in a frame session, which writes back only what an initializer gave', async () => {
    const { port1, port2 } = new MessageChannel();
    const shell = openChannel<FromFrame, ToFrame>(port1);
    const frame = openChannel<ToFrame, FromFrame>(port2);
    const received: FromFrame[] = [];
    shell.on((msg) => received.push(msg));
    const container = document.body.appendChild(document.createElement('div'));
    const stop = startFrame({ story: loaded, channel: frame, container });
    try {
      shell.send({ type: 'init', config: {}, state: null, globals: {} });
      await waitFor(() => expect(container.querySelector('output')?.textContent).toBe(String(expected)));
      await waitFor(() => expect(received.some((m) => m.type === 'rendered')).toBe(true));
      expect(received.filter((m) => m.type === 'setState')).toEqual(expected === null ? [] : [{ type: 'setState', state: expected, seq: 1, seed: true }]);
    } finally {
      act(stop);
      shell.close();
      frame.close();
      container.remove();
    }
  });
});
