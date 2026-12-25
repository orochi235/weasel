import { TrialIdContext, useLabContext } from '@weasel-js/labkit';
import { useContext } from 'react';
import type { FrameSetup } from '../frame/FrameController';
import { indexEnvOf } from '../frame/index/indexEnv';
import { IndexPage } from '../frame/index/IndexPage';
import type { StoryGlobals } from '../protocol/messages';
import type { IndexBundle } from '../story/indexBundle';
import { frameDecorators } from '../frame/frameDecorators';
import { DependenciesContext } from './dependencies';
import { LiveCopies } from './loupe/LiveCopies';
import { TrialHost } from './TrialHost';
import { setRoute } from './useRoute';

const ignoreOpen = () => {};

export interface IndexTrialProps {
  bundle: IndexBundle;
  setup: FrameSetup;
  config: unknown;
}

/** A component's index page rendered in the workshop document; `open` swaps its own trial to the story clicked. */
export function IndexTrial({ bundle, setup, config }: IndexTrialProps) {
  const lab = useLabContext();
  const trialId = useContext(TrialIdContext);
  const graph = useContext(DependenciesContext);
  const open = (id: string) => {
    if (!trialId || !lab.instruments.some((instrument) => instrument.name === id)) return;
    const made = lab.swapTrial(trialId, id);
    setRoute(id, { inPlace: true, ...(made === null ? {} : { trial: made }) });
  };
  const render = (globals: StoryGlobals, openStory: (id: string) => void) => (
    <IndexPage env={indexEnvOf(bundle, { graph, globals, decorators: frameDecorators(setup), open: openStory })} render={bundle.render} />
  );
  return (
    <>
      <TrialHost layout="fullscreen" setup={setup} config={config}>
        {(globals) => render(globals, open)}
      </TrialHost>
      <LiveCopies trialId={trialId} layout="fullscreen" setup={setup} trialConfig={config}>
        {(globals) => render(globals, ignoreOpen)}
      </LiveCopies>
    </>
  );
}
