/** A specimen's `setConfig` against random paths through objects and lists, keys named like `Object.prototype` members included. */
import { act, cleanup, render } from '@testing-library/react';
import { f } from '@weasel-js/labkit/config';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { json, runs, timeoutFor } from '../../pbt.fixture';
import { meta, story } from '../../story/define';
import { loadNativeModule } from '../../story/native';
import type { StoryContext } from '../../story/types';
import { type IndexEnv, IndexEnvContext, IndexStory } from './IndexPage';

const RUNS = 60;

/** A cell on `defaults`, with its story's context as last rendered. */
function specimen(defaults: () => unknown) {
  let ctx: StoryContext | undefined;
  const Only = story({ render: (held) => ((ctx = held as StoryContext), null) });
  const only = { ...loadNativeModule({ default: meta({ title: 'ui/Cell' }), Only }, 'ui/Cell')[0]!, config: { ...f.schema({}), defaults } };
  const env: IndexEnv = { title: 'ui/Cell', stories: [only], descriptions: {}, globals: {}, decorators: [], open: () => {}, onError: () => {} };
  render(
    <IndexEnvContext.Provider value={env}>
      <IndexStory story={only} />
    </IndexEnvContext.Provider>,
  );
  return { config: () => ctx!.config, write: (path: string, value: unknown) => act(() => ctx!.setConfig(path, value)) };
}

describe("a specimen's setConfig", () => {
  it('changes only the value at a random path through objects and lists', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.oneof(fc.constantFrom('a', 'size', 'constructor', '__proto__'), fc.nat(2)), { minLength: 1, maxLength: 4 }),
        json,
        json,
        (steps, was, value) => {
          /** A config holding `at` at the end of `steps`, beside a sibling at every level. */
          const holding = (at: unknown): unknown =>
            steps.reduceRight<unknown>((inner, step) => {
              if (typeof step === 'number') return [0, 1, 2].map((i) => (i === step ? inner : `beside ${i}`));
              return Object.fromEntries([['beside', 1], [step, inner]]);
            }, at);
          const { config, write } = specimen(() => holding(was));
          write(steps.join('.'), value);
          expect(JSON.stringify(config())).toBe(JSON.stringify(holding(value)));
          cleanup();
        },
      ),
      runs(RUNS),
    );
  }, timeoutFor(RUNS, 50));
});
