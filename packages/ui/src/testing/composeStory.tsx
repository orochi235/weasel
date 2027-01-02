import { useState, type ComponentType, type ReactNode } from 'react';
import { loadStories } from '@weasel-js/forge/test';
import { withConfigValueAt } from '@weasel-js/labkit/config';

type LoadedStory = ReturnType<typeof loadStories>[number];

/** Each story the Forge loader finds, in a trial that can mount without the workshop frame. */
export function storiesOf(mod: Record<string, unknown>): [string, ComponentType][] {
  const meta = mod.default as { title?: string; id?: string } | undefined;
  return loadStories(mod, meta?.title ?? '', undefined, meta?.id).map((story) => {
    return [story.exportName, function Trial() { return <StoryTrial story={story} />; }];
  });
}

function StoryTrial({ story }: { story: LoadedStory }): ReactNode {
  const [config, setConfig] = useState(() => story.config.defaults());
  const [state, setState] = useState(() => story.initialState ? story.initialState(config) : null);
  const ctx = {
    config, state, setState,
    setConfig: (path: string, value: unknown) => setConfig((prev: unknown) => withConfigValueAt(prev, path, value)),
    globals: story.globals ?? {}, title: story.title, name: story.name,
  };
  let inner = () => <StoryContent story={story} ctx={ctx} />;
  for (const decorate of story.decorators) {
    const wrapped = inner;
    inner = () => <>{decorate(wrapped, ctx)}</>;
  }
  return inner();
}

function StoryContent({ story, ctx }: { story: LoadedStory; ctx: Parameters<LoadedStory['render']>[0] }): ReactNode {
  return story.render(ctx);
}
