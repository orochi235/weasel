import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { borderBoxOf, useNearViewport, watchResize } from '@weasel-js/react';
import { withConfigValueAt } from '@weasel-js/labkit/config';
import { deepEqual } from '@weasel-js/registry';
import { ConfigWritesContext, createConfigWrites } from '../../csf/configWrites';
import { withStoryGlobals } from '../../shell/globals';
import { openingState } from '../../story/openingState';
import type { IndexStoryProps, LoadedStory, StoryContext } from '../../story/types';
import { StoryBoundary, StoryHost } from '../StoryHost';
import { type Apart, apartFrom } from './embedding';
import { useEnv } from './envContext';
import { OpenLink } from './OpenLink';
import { useFullscreenFit } from './useFullscreenFit';
import { mergeConfig } from './variants';

/** How far past the viewport a cell stays mounted. */
const NEAR_MARGIN = '100%';

/** The width an unmounted cell had, which `index.css` holds where the cell took it from its specimen. */
const HELD_WIDTH = '--fg-cell-held-width';

/** In place of a specimen the page does not embed: why, and a link to the story. */
export function ApartStory({ story, apart, label }: Pick<IndexStoryProps, 'story' | 'label'> & { apart: Apart }) {
  return (
    <figure className="fg-index-cell">
      <p className="fg-index-cell__apart">
        {apart.kind === 'lab' ? 'This story is a lab, a whole screen of its own.' : `This story renders in a document of its own: ${apart.reason}.`}{' '}
        <OpenLink className="fg-index-deps__link" id={story.id}>
          Open {story.name}
        </OpenLink>
      </p>
      {label === undefined ? null : <figcaption className="fg-index-cell__label">{label}</figcaption>}
    </figure>
  );
}

/** One story, interactive, or for one the page does not embed a link to it. */
export function IndexStory(props: IndexStoryProps) {
  const apart = apartFrom(props.story, useEnv());
  return apart ? <ApartStory {...props} apart={apart} /> : <StoryCell {...props} />;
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
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const el = cell.current;
    if (!near || !el) return;
    return watchResize(el, (entries) => setSize(borderBoxOf(entries.at(-1)!)));
  }, [near]);
  const { viewport } = story;
  useFullscreenFit(stage, near && story.layout === 'fullscreen' && !viewport);
  const specimen = (
    <StoryBoundary key={seed.revision} resetKey={seed.revision} onError={env.onError}>
      <IndexSpecimen story={story} over={over} near={near} />
    </StoryBoundary>
  );
  return (
    <figure
      ref={cell}
      className={`fg-index-cell fg-index-cell--${story.layout}${viewport ? ' fg-index-cell--sized' : ''}`}
      style={!near && size ? ({ minHeight: size.height, [HELD_WIDTH]: `${size.width}px` } as CSSProperties) : undefined}
      data-unmeasured={!near && !size && !viewport ? '' : undefined}
    >
      <div ref={stage} className="fg-index-cell__stage">
        {viewport ? (
          <div className="fg-index-cell__viewport" style={{ width: viewport.width, height: viewport.height }}>
            {specimen}
          </div>
        ) : (
          specimen
        )}
      </div>
      {label === undefined ? null : <figcaption className="fg-index-cell__label">{label}</figcaption>}
    </figure>
  );
}

interface SpecimenProps {
  story: LoadedStory;
  over: IndexStoryProps['config'];
  near: boolean;
}

/** The specimen from the first time it is near, so a cell never scrolled to builds no config or state. */
function IndexSpecimen(props: SpecimenProps) {
  const [reached, setReached] = useState(props.near);
  if (props.near && !reached) setReached(true);
  return reached ? <ReachedSpecimen {...props} /> : null;
}

/** Holds the specimen's config and state, which outlast its render while it is away from the viewport. */
function ReachedSpecimen({ story, over, near }: SpecimenProps) {
  const env = useEnv();
  const [{ config, taken }, setHeld] = useState(() => ({ config: mergeConfig(story.config.defaults(), over), taken: 0 }));
  const [writes] = useState(createConfigWrites);
  useLayoutEffect(() => writes.take(taken), [writes, taken]);
  const [state, setState] = useState<unknown>(() => openingState(story, config));
  const globals = withStoryGlobals(env.globals, story.globals);
  // As a story alone retries on every input, a specimen that threw renders again once any of these changes.
  const [input, setInput] = useState({ config, state, globals, revision: 0 });
  if (input.config !== config || input.state !== state || !deepEqual(input.globals, globals)) {
    setInput({ config, state, globals, revision: input.revision + 1 });
  }
  const { decorators, onError } = env;
  // Held while its inputs stand, so a write that changes nothing does not render the story again.
  const specimen = useMemo(() => {
    const ctx: StoryContext = {
      config,
      setConfig: writes.counted((path, value) =>
        setHeld((prev) => ({ config: withConfigValueAt(prev.config, path, value), taken: prev.taken + 1 })),
      ),
      state,
      setState: (next) =>
        setState((prev: unknown) => (typeof next === 'function' ? (next as (p: unknown) => unknown)(prev) : next)),
      globals: input.globals,
      title: story.title,
      name: story.name,
    };
    return (
      <ConfigWritesContext.Provider value={writes}>
        <StoryHost story={story} ctx={ctx} decorators={decorators} resetKey={input.revision} onError={onError} />
      </ConfigWritesContext.Provider>
    );
  }, [story, config, state, input.globals, input.revision, writes, decorators, onError]);
  return near ? specimen : null;
}
