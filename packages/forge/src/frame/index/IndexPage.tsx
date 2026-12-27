// The components' own entries, not the barrel: the barrel would bring every weasel-ui component into each frame.
import { Badge } from '@weasel-js/ui/components/Badge';
import { Fragment, type ReactNode, useId } from 'react';
import type { IndexFailure } from '../../story/indexBundle';
import { indexId } from '../../story/indexPages';
import type { IndexContext, LoadedStory } from '../../story/types';
import './index.css';
import { Description } from './Description';
import { apartFrom } from './embedding';
import { type IndexEnv, IndexEnvContext, useEnv } from './envContext';
import { IndexApi } from './IndexApi';
import { LabBadge } from './LabBadge';
import { IndexVariants, StoryVariants, useFirstOfEachControlSet } from './IndexVariants';
import { LibraryBadge } from './LibraryBadge';
import { OpenLink } from './OpenLink';
import { IndexStory } from './StoryCell';
import type { StoryRows } from './variants';
import num from '@weasel-js/theme/numeric.module.css';
import { getOwn } from '@weasel-js/registry';

export { type IndexEnv, IndexEnvContext } from './envContext';
export { IndexStory } from './StoryCell';

function GalleryBadge() {
  return (
    <Badge emphasis="high" variant="subtle" size="sm">
      Gallery
    </Badge>
  );
}

function DependencyList({ label, titles, empty }: { label: string; titles: readonly string[]; empty: string }) {
  const { pages } = useEnv();
  const labelId = useId();
  return (
    <div className="fg-index-deps__row">
      <dt id={labelId} className="fg-index-deps__label">
        {label}
      </dt>
      <dd className="fg-index-deps__value">
        {titles.length === 0 ? (
          <span className="fg-index-deps__empty">{empty}</span>
        ) : (
          <ul className="fg-index-deps__list" aria-labelledby={labelId}>
            {titles.map((title) => {
              const cut = title.lastIndexOf('/') + 1;
              return (
                <li key={title}>
                  <OpenLink className="fg-index-deps__link" id={pages?.get(title) ?? indexId(title)}>
                    <span className="fg-index-deps__prefix">{title.slice(0, cut)}</span>
                    {title.slice(cut)}
                  </OpenLink>
                </li>
              );
            })}
          </ul>
        )}
      </dd>
    </div>
  );
}

/** The listed components this one uses and those that use it, read from source. Nothing for a gallery. */
export function IndexDependencies() {
  const { gallery, dependencies } = useEnv();
  if (gallery || !dependencies) return null;
  if (dependencies.source === null) {
    return (
      <p className="fg-index-deps__none">
        forge found no source file for this component, so it lists none of its dependencies. It looks for the
        import the meta&rsquo;s <code>component</code> names, or else the one the title&rsquo;s last segment names.
      </p>
    );
  }
  return (
    <dl className="fg-index-deps" aria-label="Dependencies">
      <DependencyList label="Uses" titles={dependencies.uses} empty="No listed component." />
      <DependencyList label="Used by" titles={dependencies.usedBy} empty="No listed component uses it." />
    </dl>
  );
}

const DAY = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function HistoryDate({ label, iso, version }: { label: string; iso: string; version: string | null }) {
  return (
    <div className="fg-index-history__item">
      <dt className="fg-index-history__label">{label}</dt>
      <dd className={`fg-index-history__value ${num.numeric}`}>
        <time dateTime={iso}>{DAY.format(new Date(iso))}</time> ({version ?? 'unreleased'})
      </dd>
    </div>
  );
}

/** When the component's source file was created and last changed, each with the release that shipped it, read from
 *  git. Nothing for a gallery, or for a source file git has never committed. */
export function IndexHistory() {
  const { gallery, dependencies } = useEnv();
  const history = gallery ? undefined : dependencies?.history;
  if (!history) return null;
  return (
    <dl className="fg-index-history" aria-label="History">
      <HistoryDate label="Created" iso={history.created} version={history.introduced} />
      <HistoryDate label="Modified" iso={history.modified} version={history.modifiedIn} />
    </dl>
  );
}

function StoryText({ id, name, headingId }: { id: string; name: string; headingId: string }) {
  const env = useEnv();
  const description = getOwn(env.descriptions, id);
  return (
    <div className="fg-index-story__text">
      <header className="fg-index-story__head">
        <h2 id={headingId} className="fg-index-story__name">
          <OpenLink className="fg-index-story__link" id={id}>
            {name}
          </OpenLink>
        </h2>
        {!env.gallery && env.galleries?.includes(id) ? <GalleryBadge /> : null}
        {env.labs?.includes(id) ? <LabBadge /> : null}
      </header>
      {description ? <Description text={description} className="fg-index-story__description" /> : null}
    </div>
  );
}

function StorySection({ story, variants }: { story: LoadedStory; variants: StoryRows | undefined }) {
  const env = useEnv();
  const headingId = useId();
  return (
    <section className="fg-index-story" aria-labelledby={headingId}>
      <div className="fg-index-story__main">
        <StoryText id={story.id} name={story.name} headingId={headingId} />
        {apartFrom(story, env)?.kind === 'lab' ? null : <IndexStory story={story} />}
      </div>
      {variants ? <StoryVariants story={story} of={variants} /> : null}
    </section>
  );
}

function FailedStory({ failure }: { failure: IndexFailure }) {
  const headingId = useId();
  return (
    <section className="fg-index-story" aria-labelledby={headingId}>
      <div className="fg-index-story__main">
        <StoryText id={failure.id} name={failure.name} headingId={headingId} />
        <pre className="fg-frame__fault">{failure.error.message}</pre>
      </div>
    </section>
  );
}

function FailedStories({ failures }: { failures: readonly IndexFailure[] }) {
  return failures.map((failure) => <FailedStory key={failure.id} failure={failure} />);
}

/** The generated page: the component's title and description, then each story, with the variants of the first of
 *  each set of controls. */
export function DefaultIndex() {
  const env = useEnv();
  const withVariants = useFirstOfEachControlSet(env.stories);
  const { failures = [] } = env;
  const segments = env.title.split('/');
  const name = segments.pop();
  const { library } = env;
  if (library !== undefined && segments[0] === library) segments.shift();
  const withApi = env.api !== undefined;
  return (
    <article className={withApi ? 'fg-index fg-index--api' : 'fg-index'}>
      <header className="fg-index__head">
        {segments.length > 0 || library !== undefined ? (
          <p className="fg-index__path">
            {library !== undefined ? <LibraryBadge library={library} className="fg-index__library" /> : null}
            {segments.join(' / ')}
          </p>
        ) : null}
        <div className="fg-index__title-row">
          <h1 className="fg-index__title">{name}</h1>
          {env.gallery ? <GalleryBadge /> : null}
        </div>
        {env.description ? <Description text={env.description} className="fg-index__description" /> : null}
        <IndexHistory />
        <IndexDependencies />
      </header>
      <div className="fg-index__body">
        <IndexApi />
        <div className="fg-index__stories">
          {env.stories.map((story, i) => (
            <Fragment key={story.id}>
              <FailedStories failures={failures.filter((f) => f.before === i)} />
              <StorySection story={story} variants={withVariants.get(story)} />
            </Fragment>
          ))}
          <FailedStories failures={failures.filter((f) => f.before >= env.stories.length)} />
        </div>
      </div>
    </article>
  );
}

/** What a component's own index page is handed. */
export function indexContext(env: IndexEnv): IndexContext {
  return {
    title: env.title,
    ...(env.description === undefined ? {} : { description: env.description }),
    stories: env.stories,
    globals: env.globals,
    Story: IndexStory,
    Variants: IndexVariants,
    DefaultIndex,
    Dependencies: IndexDependencies,
    History: IndexHistory,
    Api: IndexApi,
    gallery: env.gallery ?? false,
    open: env.open,
  };
}

/** The page itself: the component's own, or the generated one. A page of its own is handed only the stories that
 *  loaded, so those that failed are listed ahead of it. */
export function IndexPage({ env, render }: { env: IndexEnv; render: ((ctx: IndexContext) => ReactNode) | null }) {
  if (!render) return <IndexEnvContext.Provider value={env}><DefaultIndex /></IndexEnvContext.Provider>;
  const { failures = [], ...own } = env;
  return (
    <IndexEnvContext.Provider value={own}>
      {failures.length > 0 ? <div className="fg-index"><FailedStories failures={failures} /></div> : null}
      {render(indexContext(own))}
    </IndexEnvContext.Provider>
  );
}
