import { formatRoute } from '../../route/url';
import { getOwn } from '@weasel-js/registry';
import type { StoryGlobals } from '../../protocol/messages';
import type { IndexBundle } from '../../story/indexBundle';
import { isGallery } from '../../story/tags';
import type { Decorator, ComponentGraph } from '../../story/types';
import type { IndexEnv } from './IndexPage';

/** What an index page's document adds to its bundle. */
export interface IndexEnvInputs {
  /** The component graph, or null where it has not arrived or the document has none. */
  graph: ComponentGraph | null;
  globals: StoryGlobals;
  /** The frame config's, outermost. */
  decorators: readonly Decorator[];
  open: (id: string) => void;
  workshopUrl?: () => string;
}

/** What every cell of `bundle`'s page shares, in whichever document renders it. */
export function indexEnvOf(bundle: IndexBundle, { graph, globals, decorators, open, workshopUrl = () => window.location.href }: IndexEnvInputs): IndexEnv {
  const gallery = isGallery(bundle);
  const dependencies = gallery || !graph ? undefined : getOwn(graph, bundle.title);
  return {
    title: bundle.title,
    library: bundle.library,
    ...(bundle.description === undefined ? {} : { description: bundle.description }),
    stories: bundle.stories,
    failures: bundle.failures,
    descriptions: bundle.descriptions,
    gallery,
    galleries: bundle.galleries,
    labs: bundle.labs,
    pages: bundle.pages,
    ...(dependencies ? { dependencies } : {}),
    ...(gallery || bundle.api === undefined ? {} : { api: bundle.api }),
    globals,
    decorators,
    open,
    href: (id) => new URL(formatRoute({ story: id, params: {} }), workshopUrl()).href,
    // A story that throws shows its error in its own cell; the rest of the page is still worth reading.
    onError: (error) => console.error(error),
  };
}
