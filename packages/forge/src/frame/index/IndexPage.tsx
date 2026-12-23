import { withStoryGlobals } from '../../shell/globals';
// The components' own entries, not the barrel: the barrel would bring every weasel-ui component into each frame.
import { Badge } from '@weasel-js/ui/components/Badge';
import {
  Fragment,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { formatRoute } from '../../route/url';
import type { IndexFailure } from '../../story/indexBundle';
import { indexId } from '../../story/indexPages';
import { openingState } from '../../story/openingState';
import type { IndexContext, IndexStoryProps, LoadedStory, StoryContext } from '../../story/types';
import { StoryBoundary, StoryHost } from '../StoryHost';
import { useNearViewport, watchResize } from '@weasel-js/react';
import { mergeConfig, variantRows, withValueAt } from './variants';
import './index.css';
import { Description } from './Description';
import { useFullscreenFit } from './useFullscreenFit';
import { type IndexEnv, IndexEnvContext, useEnv } from './envContext';
import { IndexApi } from './IndexApi';
import { LabBadge } from './LabBadge';
import { LibraryBadge } from './LibraryBadge';
import num from '@weasel-js/theme/numeric.module.css';
import { deepEqual, getOwn } from '@weasel-js/registry';

export { type IndexEnv, IndexEnvContext } from './envContext';

/** How far past the viewport a cell stays mounted. */
const NEAR_MARGIN = '100%';

/** In place of an isolated story's specimen, which would lack the document the story says it needs. */
function OwnDocument({ story, label }: Pick<IndexStoryProps, 'story' | 'label'>) {
  return (
    <figure className="fg-index-cell">
      <p className="fg-index-cell__apart">
        This story renders in a document of its own: {story.isolate}.{' '}
        <OpenLink className="fg-index-deps__link" id={story.id}>
          Open {story.name}
        </OpenLink>
      </p>
      {label === undefined ? null : <figcaption className="fg-index-cell__label">{label}</figcaption>}
    </figure>
  );
}

/** One story, interactive, or for an isolated one a link to it. */
export function IndexStory(props: IndexStoryProps) {
  return props.story.isolate === null ? <StoryCell {...props} /> : <OwnDocument {...props} />;
}

/**
 * One story at its defaults with `config` over them. It keeps its own config and state, so it stays interactive, and
 * it mounts only while near the viewport, so a page of canvas stories stays under the browser's WebGL context cap.
 */
function StoryCell({ story, config: over, label }: IndexStoryProps) {
  const env = useEnv();
  const [seed, setSeed] = useState({ story, over, revision: 0 });
  if (seed.story !== story || !deepEqual(seed.over, over)) {
    setSeed({ story, over, revision: seed.revision + 1 });
  }
  const cell = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  // Starts unmounted, so a page of canvas stories never mounts every cell at once.
  const near = useNearViewport(cell, NEAR_MARGIN, false);
  // Held while unmounted, so scrolling past a cell does not move everything after it.
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const el = cell.current;
    if (!near || !el) return;
    return watchResize(el, () => setHeight(el.getBoundingClientRect().height));
  }, [near]);
  useFullscreenFit(stage, near && story.layout === 'fullscreen');
  return (
    <figure
      ref={cell}
      className={`fg-index-cell fg-index-cell--${story.layout}`}
      style={!near && height !== null ? { minHeight: height } : undefined}
    >
      <div ref={stage} className="fg-index-cell__stage">
        <StoryBoundary key={seed.revision} resetKey={seed.revision} onError={env.onError}>
          <IndexSpecimen story={story} over={over} near={near} />
        </StoryBoundary>
      </div>
      {label === undefined ? null : <figcaption className="fg-index-cell__label">{label}</figcaption>}
    </figure>
  );
}

function IndexSpecimen({ story, over, near }: { story: LoadedStory; over: IndexStoryProps['config']; near: boolean }) {
  const env = useEnv();
  const [config, setConfig] = useState(() => mergeConfig(story.config.defaults(), over));
  const [state, setState] = useState<unknown>(() => openingState(story, config));
  const ctx: StoryContext = {
    config,
    setConfig: (path, value) => setConfig((prev: unknown) => withValueAt(prev, path, value)),
    state,
    setState: (next) =>
      setState((prev: unknown) => (typeof next === 'function' ? (next as (p: unknown) => unknown)(prev) : next)),
    globals: withStoryGlobals(env.globals, story.globals),
    title: story.title,
    name: story.name,
  };
  return near ? <StoryHost story={story} ctx={ctx} decorators={env.decorators} resetKey={0} onError={env.onError} /> : null;
}

/** `story` once per value of each boolean and enum control, every other control at its default. Each row is headed one
 *  level below the story's `h2`, and named for the story as well, since every story's rows share labels. */
export function IndexVariants({ story }: { story: LoadedStory }) {
  const rows = useMemo(() => variantRows(story.config), [story]);
  const defaults = useMemo(() => story.config.defaults(), [story]);
  if (rows.length === 0) return null;
  if (story.isolate !== null) return <OwnDocument story={story} />;
  return (
    <div className="fg-index-variants">
      {rows.map((row) => (
        <section key={row.path} className="fg-index-variants__row" aria-label={`${story.name}: ${row.label}`}>
          <h3 className="fg-index-variants__label">{row.label}</h3>
          <div className="fg-index-variants__cells">
            {row.values.map((v) => (
              <IndexStory
                key={String(v.value)}
                story={story}
                config={withValueAt(defaults, row.path, v.value) as Record<string, unknown>}
                label={v.label}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function GalleryBadge() {
  return (
    <Badge emphasis="high" variant="subtle" size="sm">
      Gallery
    </Badge>
  );
}

/** A link to `id` in the workshop. A plain click opens it in place; a modified one is left to the browser. */
function OpenLink({ id, className, children }: { id: string; className: string; children: ReactNode }) {
  const env = useEnv();
  const follow = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    env.open(id);
  };
  return (
    <a className={className} href={env.href?.(id) ?? formatRoute({ story: id, params: {} })} onClick={follow}>
      {children}
    </a>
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

function StorySection({ story, variants }: { story: LoadedStory; variants: boolean }) {
  const env = useEnv();
  const headingId = useId();
  return (
    <section className="fg-index-story" aria-labelledby={headingId}>
      <div className="fg-index-story__main">
        <StoryText id={story.id} name={story.name} headingId={headingId} />
        {env.labs?.includes(story.id) ? null : <IndexStory story={story} />}
      </div>
      {variants ? <IndexVariants story={story} /> : null}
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

/** Which of `stories` show their variants: the first of each set of controls, leaving out labs
 *  and isolated stories, which the page does not embed. Stories of one CSF
 *  file share their meta's controls, and the same rows under every story would only repeat. */
function firstOfEachControlSet(stories: readonly LoadedStory[], labs: readonly string[]): Set<string> {
  const seen = new Set<string>();
  const shown = new Set<string>();
  for (const story of stories) {
    if (labs.includes(story.id) || story.isolate !== null) continue;
    const key = JSON.stringify(variantRows(story.config));
    if (seen.has(key)) continue;
    seen.add(key);
    shown.add(story.id);
  }
  return shown;
}

/** The generated page: the component's title and description, then each story, with the variants of the first of
 *  each set of controls. */
export function DefaultIndex() {
  const env = useEnv();
  const withVariants = useMemo(() => firstOfEachControlSet(env.stories, env.labs ?? []), [env.stories, env.labs]);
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
              <StorySection story={story} variants={withVariants.has(story.id)} />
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
